use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked},
};

#[event]
pub struct Refunded {
    pub player: Pubkey,
    pub table: Pubkey,
    pub amount: u64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64, preset: u8)]
pub struct Refund<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: entry owner
    pub player: UncheckedAccount<'info>,

    #[account(seeds = [PICKD_SEED], bump = pickd_account.bump)]
    pub pickd_account: Account<'info, PickdAccount>,

    /// CHECK: unchecked because it could be delegated to the ER
    #[account(seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()], bump)]
    pub round_account: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [ENTRY_SEED, round_account.key().as_ref(), &preset.to_le_bytes(), player.key().as_ref()],
        bump = entry_account.bump,
    )]
    pub entry_account: Account<'info, EntryAccount>,

    #[account(mut, address = entry_account.table @ PickdError::EntryMismatch)]
    pub table_account: Account<'info, TableAccount>,

    #[account(
        mut,
        seeds = [STATS_SEED, player.key().as_ref(), &preset.to_le_bytes()],
        bump = player_stats.bump,
    )]
    pub player_stats: Account<'info, PlayerStatsAccount>,

    #[account(address = pickd_account.usdc_mint)]
    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = usdc_mint,
        associated_token::authority = player,
        associated_token::token_program = token_program,
    )]
    pub player_token: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = table_account,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

impl<'info> Refund<'info> {
    pub fn refund(&mut self) -> Result<()> {
        require!(!self.entry_account.claimed, PickdError::AlreadyClaimed);

        let (status, lock_ts) = {
            let data = self.round_account.try_borrow_data()?;
            let round = RoundAccount::try_deserialize(&mut &data[..])?;
            (round.status, round.lock_ts)
        };

        let now = Clock::get()?.unix_timestamp;
        let eligible = status == RoundStatus::Refundable
            || (now >= lock_ts && self.table_account.players.len() < MIN_PLAYERS);
        require!(eligible, PickdError::EntryNotRefundable);

        let amount = FEE_PRESETS[self.entry_account.preset as usize];

        let round_key = self.table_account.round;
        let preset_bytes = self.table_account.preset.to_le_bytes();
        let index_bytes = self.table_account.index.to_le_bytes();
        let bump = [self.table_account.bump];
        let seeds: &[&[u8]] = &[
            TABLE_SEED,
            round_key.as_ref(),
            &preset_bytes,
            &index_bytes,
            &bump,
        ];
        let signer_seeds: &[&[&[u8]]] = &[seeds];

        let cpi_accounts = TransferChecked {
            from: self.vault.to_account_info(),
            mint: self.usdc_mint.to_account_info(),
            to: self.player_token.to_account_info(),
            authority: self.table_account.to_account_info(),
        };
        let cpi_ctx =
            CpiContext::new_with_signer(self.token_program.key(), cpi_accounts, signer_seeds);
        transfer_checked(cpi_ctx, amount, self.usdc_mint.decimals)?;

        let table = &mut self.table_account;
        table.pot = table
            .pot
            .checked_sub(amount)
            .ok_or(PickdError::MathOverflow)?;

        self.entry_account.claimed = true;
        self.player_stats.played = self.player_stats.played.saturating_sub(1);

        emit!(Refunded {
            player: self.player.key(),
            table: self.table_account.key(),
            amount,
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<Refund>, _series: u8, _id: u64, _preset: u8) -> Result<()> {
    ctx.accounts.refund()?;
    Ok(())
}

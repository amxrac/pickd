use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked},
};

#[event]
pub struct Claimed {
    pub player: Pubkey,
    pub table: Pubkey,
    pub amount: u64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64, preset: u8)]
pub struct Claim<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: entry owner
    pub player: UncheckedAccount<'info>,

    #[account(seeds = [PICKD_SEED], bump = pickd_account.bump)]
    pub pickd_account: Account<'info, PickdAccount>,

    #[account(
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,

    #[account(
        mut,
        seeds = [ENTRY_SEED, round_account.key().as_ref(), &preset.to_le_bytes(), player.key().as_ref()],
        bump = entry_account.bump,
    )]
    pub entry_account: Account<'info, EntryAccount>,

    #[account(address = entry_account.table @ PickdError::EntryMismatch)]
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

impl<'info> Claim<'info> {
    pub fn claim(&mut self) -> Result<()> {
        require!(!self.entry_account.claimed, PickdError::AlreadyClaimed);

        let table = &self.table_account;
        require!(table.settled, PickdError::TableNotSettled);

        let player = self.player.key();
        let seat = table
            .players
            .iter()
            .position(|p| *p == player)
            .ok_or(PickdError::EntryMismatch)?;
        require!(table.winners & (1u8 << seat) != 0, PickdError::NotAWinner);

        let amount = table.pot / table.winner_count as u64;

        let round_key = table.round;
        let preset_bytes = table.preset.to_le_bytes();
        let index_bytes = table.index.to_le_bytes();
        let bump = [table.bump];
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

        self.entry_account.claimed = true;

        let stats = &mut self.player_stats;
        stats.wins = stats.wins.checked_add(1).ok_or(PickdError::MathOverflow)?;
        stats.total_won = stats
            .total_won
            .checked_add(amount)
            .ok_or(PickdError::MathOverflow)?;

        emit!(Claimed {
            player,
            table: self.table_account.key(),
            amount,
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<Claim>, _series: u8, _id: u64, _preset: u8) -> Result<()> {
    ctx.accounts.claim()?;
    Ok(())
}

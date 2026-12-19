use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked},
};

#[event]
pub struct TableJoined {
    pub round: Pubkey,
    pub preset: u8,
    pub table_index: u32,
    pub player: Pubkey,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64, preset: u8, table_index: u32)]
pub struct JoinTable<'info> {
    #[account(mut)]
    pub player: Signer<'info>,

    #[account(
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
    )]
    pub pickd_account: Account<'info, PickdAccount>,

    #[account(
        mut,
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,

    #[account(
        init_if_needed,
        payer = player,
        seeds = [TABLE_SEED, round_account.key().as_ref(), &preset.to_le_bytes(), &table_index.to_le_bytes()],
        space = TableAccount::DISCRIMINATOR.len() + TableAccount::INIT_SPACE,
        bump
    )]
    pub table_account: Account<'info, TableAccount>,

    #[account(
        init,
        payer = player,
        seeds = [ENTRY_SEED, round_account.key().as_ref(), &preset.to_le_bytes(), player.key().as_ref()],
        space = EntryAccount::DISCRIMINATOR.len() + EntryAccount::INIT_SPACE,
        bump
    )]
    pub entry_account: Account<'info, EntryAccount>,

    #[account(
        init_if_needed,
        payer = player,
        space = PlayerStatsAccount::DISCRIMINATOR.len() + PlayerStatsAccount::INIT_SPACE,
        seeds = [STATS_SEED, player.key().as_ref(), &preset.to_le_bytes()],
        bump
    )]
    pub player_stats: Account<'info, PlayerStatsAccount>,

    #[account(address = pickd_account.usdc_mint)]
    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = player,
        token::token_program = token_program,
    )]
    pub player_token: InterfaceAccount<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = player,
        associated_token::mint = usdc_mint,
        associated_token::authority = table_account,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

impl<'info> JoinTable<'info> {
    pub fn join_table(
        &mut self,
        preset: u8,
        table_index: u32,
        picks: [u8; PICKS_PER_ENTRY],
        name: String,
        bumps: &JoinTableBumps,
    ) -> Result<()> {
        require!((preset as usize) < LEAGUE_COUNT, PickdError::InvalidPreset);

        let now = Clock::get()?.unix_timestamp;
        require!(
            self.round_account.status == RoundStatus::Open && now < self.round_account.lock_ts,
            PickdError::RoundNotOpen
        );

        require!(
            table_index == self.round_account.open_table[preset as usize],
            PickdError::StaleTable
        );

        self.round_account.validate_picks(&picks)?;

        let player_name = encode_name(&name)?;

        let round_key = self.round_account.key();
        let table = &mut self.table_account;

        require!(table.players.len() < MAX_SEATS, PickdError::TableFull);

        if table.round == Pubkey::default() {
            table.round = round_key;
            table.preset = preset;
            table.index = table_index;
            table.bump = bumps.table_account;
        }

        let fee = FEE_PRESETS[preset as usize];
        let cpi_accounts = TransferChecked {
            from: self.player_token.to_account_info(),
            mint: self.usdc_mint.to_account_info(),
            to: self.vault.to_account_info(),
            authority: self.player.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(self.token_program.key(), cpi_accounts);
        transfer_checked(cpi_ctx, fee, self.usdc_mint.decimals)?;

        let seat = table.players.len();
        table.players.push(self.player.key());
        table.names[seat] = player_name;
        table.pot = table.pot.checked_add(fee).ok_or(PickdError::MathOverflow)?;

        if table.players.len() == MIN_PLAYERS {
            self.round_account.playable_tables = self
                .round_account
                .playable_tables
                .checked_add(1)
                .ok_or(PickdError::MathOverflow)?;
        }

        for &p in picks.iter() {
            let app = &mut self.round_account.apps[p as usize];
            app.picks = app.picks.checked_add(1).ok_or(PickdError::MathOverflow)?;
        }

        if table.players.len() == MAX_SEATS {
            let next = &mut self.round_account.open_table[preset as usize];
            *next = next.checked_add(1).ok_or(PickdError::MathOverflow)?;
        }

        let stats = &mut self.player_stats;
        if stats.player == Pubkey::default() {
            stats.player = self.player.key();
            stats.league = preset;
            stats.bump = bumps.player_stats;
        }

        stats.played = stats
            .played
            .checked_add(1)
            .ok_or(PickdError::MathOverflow)?;
        stats.fees_paid = stats
            .fees_paid
            .checked_add(fee)
            .ok_or(PickdError::MathOverflow)?;

        self.entry_account.set_inner(EntryAccount {
            round: round_key,
            table: self.table_account.key(),
            player: self.player.key(),
            preset,
            picks,
            claimed: false,
            bump: bumps.entry_account,
        });

        emit!(TableJoined {
            round: round_key,
            preset,
            table_index,
            player: self.player.key(),
        });

        Ok(())
    }
}

pub fn encode_name(name: &str) -> Result<[u8; MAX_NAME_LEN]> {
    let bytes = name.as_bytes();
    require!(bytes.len() <= MAX_NAME_LEN, PickdError::NameTooLong);
    let mut out = [0u8; MAX_NAME_LEN];
    out[..bytes.len()].copy_from_slice(bytes);
    Ok(out)
}

pub fn handler(
    ctx: Context<JoinTable>,
    _series: u8,
    _id: u64,
    preset: u8,
    table_index: u32,
    picks: [u8; PICKS_PER_ENTRY],
    name: String,
) -> Result<()> {
    ctx.accounts
        .join_table(preset, table_index, picks, name, &ctx.bumps)?;
    Ok(())
}

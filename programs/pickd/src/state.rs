use crate::constants::*;
use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct PickdAccount {
    pub authority: Pubkey,
    pub keeper: Pubkey,
    pub usdc_mint: Pubkey,
    pub series: [Series; SERIES_COUNT],
    #[max_len(MAX_APPS)]
    pub apps: Vec<App>,
    pub editing: bool,
    pub pending_authority: Option<Pubkey>,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct App {
    pub mint: Pubkey,
    pub feed: Pubkey,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct AppCount {
    pub mint: Pubkey,
    pub count: u32,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct Series {
    pub next_round_id: u64,
    pub last_locked_round_id: u64,
    #[max_len(MAX_APPS)]
    pub last_counts: Vec<AppCount>,
}

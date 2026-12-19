use crate::{constants::*, error::*};
use anchor_lang::prelude::*;
use pyth_solana_receiver_sdk::price_update::PriceUpdateV2;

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

#[account]
#[derive(InitSpace)]
pub struct RoundAccount {
    pub keeper: Pubkey,
    pub series: u8,
    pub id: u64,
    pub lock_ts: i64,
    pub end_ts: i64,
    pub started_ts: i64,
    #[max_len(MAX_APPS)]
    pub apps: Vec<RoundApp>,
    pub boosted: Option<u8>,
    pub status: RoundStatus,
    pub open_table: [u32; LEAGUE_COUNT],
    pub playable_tables: u32,
    pub bump: u8,
}

impl RoundAccount {
    pub fn validate_picks(&self, picks: &[u8; PICKS_PER_ENTRY]) -> Result<()> {
        let mut cost: u16 = 0;
        for (i, &p) in picks.iter().enumerate() {
            require!((p as usize) < self.apps.len(), PickdError::InvalidPick);
            require!(!picks[..i].contains(&p), PickdError::DuplicatePick);
            cost = cost
                .checked_add(self.apps[p as usize].cost as u16)
                .ok_or(PickdError::MathOverflow)?;
        }
        require!(cost <= BUDGET, PickdError::OverBudget);

        Ok(())
    }

    pub fn entry_score(&self, picks: &[u8; PICKS_PER_ENTRY]) -> i64 {
        picks
            .iter()
            .map(|&p| pick_score_bps(&self.apps[p as usize], self.boosted == Some(p)))
            .sum()
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, InitSpace)]
pub struct RoundApp {
    pub mint: Pubkey,
    pub feed: Pubkey,
    pub cost: u8,
    pub picks: u32,
    pub start_price: i64,
    pub last_price: i64,
    pub last_price_ts: i64,
    pub end_price: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Debug, Eq, InitSpace)]
pub enum RoundStatus {
    Open,
    Locked,
    Live,
    Ended,
    Settled,
    Refundable,
    Delegated,
    Aborted,
}

#[account]
#[derive(InitSpace)]
pub struct TableAccount {
    pub round: Pubkey,
    pub preset: u8,
    pub index: u32,
    #[max_len(MAX_SEATS)]
    pub players: Vec<Pubkey>,
    pub names: [[u8; MAX_NAME_LEN]; MAX_SEATS],
    pub pot: u64,
    pub settled: bool,
    pub winners: u8,
    pub winner_count: u8,
    pub scores: [i64; MAX_SEATS],
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct EntryAccount {
    pub round: Pubkey,
    pub table: Pubkey,
    pub player: Pubkey,
    pub preset: u8,
    pub picks: [u8; PICKS_PER_ENTRY],
    pub claimed: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct PlayerStatsAccount {
    pub player: Pubkey,
    pub league: u8,
    pub played: u32,
    pub wins: u32,
    pub total_won: u64,
    pub fees_paid: u64,
    pub bump: u8,
}

pub fn pick_score_bps(app: &RoundApp, boosted: bool) -> i64 {
    if app.start_price <= 0 {
        return 0;
    }

    let start = app.start_price as i128;
    let change = (app.end_price as i128 - start) * BPS / start;
    let capped = change.clamp(-MAX_RETURN_BPS, MAX_RETURN_BPS) as i64;

    if boosted && capped > 0 {
        capped * 2
    } else {
        capped
    }
}

pub fn start_deadline(lock_ts: i64, series: u8) -> i64 {
    lock_ts + START_GRACES[series as usize]
}

pub fn read_feed_price(feed: &AccountInfo, expected: &Pubkey) -> Result<(i64, i64)> {
    require_keys_eq!(feed.key(), *expected, PickdError::InvalidFeed);
    require_keys_eq!(
        *feed.owner,
        PRICE_ORACLE_PROGRAM_ID,
        PickdError::InvalidFeed
    );

    let data = feed.try_borrow_data()?;
    let update = PriceUpdateV2::try_deserialize_unchecked(&mut data.as_ref())?;
    let price = update.get_price_no_older_than(
        &Clock::get()?,
        MAX_PRICE_AGE_SECONDS,
        &expected.to_bytes(),
    )?;
    require!(price.price > 0, PickdError::InvalidPrice);

    Ok((price.price, price.publish_time))
}

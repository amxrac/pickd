use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

#[event]
pub struct RoundLocked {
    pub series: u8,
    pub id: u64,
    pub locked_at: i64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct LockRound<'info> {
    #[account(
        mut,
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
}

impl<'info> LockRound<'info> {
    pub fn lock_round(&mut self, series: u8, id: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            self.round_account.status == RoundStatus::Open,
            PickdError::RoundNotOpen
        );
        require!(
            now >= self.round_account.lock_ts,
            PickdError::LockTimeNotReached
        );

        let series_data = &mut self.pickd_account.series[series as usize];
        require!(
            id > series_data.last_locked_round_id,
            PickdError::RoundOutOfOrder
        );

        series_data.last_counts = self
            .round_account
            .apps
            .iter()
            .map(|a| AppCount {
                mint: a.mint,
                count: a.picks,
            })
            .collect();
        series_data.last_locked_round_id = id;

        let empty = self.round_account.apps.iter().all(|a| a.picks == 0);
        self.round_account.status = if empty {
            RoundStatus::Settled
        } else if self.round_account.playable_tables == 0 {
            RoundStatus::Refundable
        } else {
            RoundStatus::Locked
        };

        emit!(RoundLocked {
            series,
            id,
            locked_at: now
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<LockRound>, series: u8, id: u64) -> Result<()> {
    ctx.accounts.lock_round(series, id)?;
    Ok(())
}

use anchor_lang::prelude::*;

use crate::{constants::*, error::*, state::*};

#[event]
pub struct RoundAborted {
    pub series: u8,
    pub id: u64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct AbortRound<'info> {
    #[account(
            mut,
            seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
            bump = round_account.bump,
        )]
    pub round_account: Account<'info, RoundAccount>,
}

impl<'info> AbortRound<'info> {
    pub fn abort_round(&mut self) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            self.round_account.status == RoundStatus::Locked,
            PickdError::RoundNotLocked
        );
        require!(
            now >= start_deadline(self.round_account.lock_ts, self.round_account.series),
            PickdError::StartDeadlineNotReached
        );

        self.round_account.status = RoundStatus::Refundable;

        emit!(RoundAborted {
            series: self.round_account.series,
            id: self.round_account.id,
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<AbortRound>, _series: u8, _id: u64) -> Result<()> {
    ctx.accounts.abort_round()?;
    Ok(())
}

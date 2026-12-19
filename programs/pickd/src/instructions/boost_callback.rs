use crate::state::*;
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{anchor::vrf_callback, vrf};

#[event]
pub struct BoostRevealed {
    pub round: Pubkey,
    pub app_index: u8,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct BoostCallback<'info> {
    #[account(mut)]
    pub round_account: Account<'info, RoundAccount>,
}

impl<'info> BoostCallback<'info> {
    pub fn boost_callback(&mut self, randomness: [u8; 32]) -> Result<()> {
        let round = &mut self.round_account;
        let now = Clock::get()?.unix_timestamp;

        if round.boosted.is_some()
            || round.status != RoundStatus::Live
            || round.apps.is_empty()
            || now >= round.end_ts
        {
            return Ok(());
        }

        let max = (round.apps.len() - 1) as u8;
        let idx = vrf::rnd::random_u8_with_range(&randomness, 0, max);
        round.boosted = Some(idx);

        emit!(BoostRevealed {
            round: round.key(),
            app_index: idx
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<BoostCallback>, randomness: [u8; 32]) -> Result<()> {
    ctx.accounts.boost_callback(randomness)?;
    Ok(())
}

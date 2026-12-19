use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::commit;
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};

#[event]
pub struct RoundEnded {
    pub series: u8,
    pub id: u64,
    pub ended_at: i64,
}

#[commit]
#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct EndRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,
}

impl<'info> EndRound<'info> {
    pub fn end_round(&mut self) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round = &mut self.round_account;

        require!(round.status == RoundStatus::Live, PickdError::RoundNotLive);
        require!(now >= round.end_ts, PickdError::RoundNotEnded);

        let cutoff = round.end_ts - END_PRICE_TOLERANCE[round.series as usize];
        for app in round.apps.iter_mut() {
            if app.last_price_ts >= cutoff {
                app.end_price = app.last_price;
            } else {
                app.end_price = app.start_price;
            }
        }

        round.status = RoundStatus::Ended;

        let (series, id) = (round.series, round.id);
        self.round_account.exit(&crate::ID)?;

        MagicIntentBundleBuilder::new(
            self.payer.to_account_info(),
            self.magic_context.to_account_info(),
            self.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[self.round_account.to_account_info()])
        .build_and_invoke()?;

        emit!(RoundEnded {
            series,
            id,
            ended_at: now
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<EndRound>, _series: u8, _id: u64) -> Result<()> {
    ctx.accounts.end_round()?;
    Ok(())
}

use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::commit;
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};

#[event]
pub struct DelegatedRoundAborted {
    pub series: u8,
    pub id: u64,
}

#[commit]
#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct AbortDelegatedRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,
}

impl<'info> AbortDelegatedRound<'info> {
    pub fn abort_delegated_round(&mut self) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            self.round_account.status == RoundStatus::Delegated,
            PickdError::RoundNotDelegated
        );
        require!(
            now >= start_deadline(self.round_account.lock_ts, self.round_account.series),
            PickdError::StartDeadlineNotReached
        );

        self.round_account.status = RoundStatus::Refundable;
        let (series, id) = (self.round_account.series, self.round_account.id);

        self.round_account.exit(&crate::ID)?;

        MagicIntentBundleBuilder::new(
            self.payer.to_account_info(),
            self.magic_context.to_account_info(),
            self.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[self.round_account.to_account_info()])
        .build_and_invoke()?;

        emit!(DelegatedRoundAborted { series, id });
        Ok(())
    }
}

pub fn handler(ctx: Context<AbortDelegatedRound>, _series: u8, _id: u64) -> Result<()> {
    ctx.accounts.abort_delegated_round()?;
    Ok(())
}

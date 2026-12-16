use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{anchor::delegate, cpi::DelegateConfig};

use crate::{constants::*, error::*, state::*};

#[event]
pub struct RoundDelegated {
    pub series: u8,
    pub id: u64,
}

#[delegate]
#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct DelegateRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: Pda to be delegated
    #[account(
            mut,
            del,
            seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
            bump
        )]
    pub round_account: UncheckedAccount<'info>,

    /// CHECK: Validator account supplied to the delegation program
    #[account(address = ER_VALIDATOR)]
    pub validator: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

impl<'info> DelegateRound<'info> {
    pub fn delegate_round(&self, series: u8, id: u64) -> Result<()> {
        require_keys_eq!(
            *self.round_account.owner,
            crate::ID,
            PickdError::AlreadyDelegated
        );

        let mut data = self.round_account.try_borrow_mut_data()?;
        let mut round = RoundAccount::try_deserialize(&mut &data[..])?;
        require!(
            round.status == RoundStatus::Locked,
            PickdError::RoundNotLocked
        );

        let now = Clock::get()?.unix_timestamp;
        require!(
            now < start_deadline(round.lock_ts, round.series),
            PickdError::StartDeadlinePassed
        );

        round.status = RoundStatus::Delegated;
        let mut writer: &mut [u8] = &mut data[..];
        round.try_serialize(&mut writer)?;
        drop(data);

        let series_bytes = series.to_le_bytes();
        let id_bytes = id.to_le_bytes();
        let pda_seeds: &[&[u8]] = &[ROUND_SEED, &series_bytes, &id_bytes];

        // Hand the round_account PDA over to the Ephemeral Rollup
        self.delegate_round_account(
            &self.payer,
            pda_seeds,
            DelegateConfig {
                validator: Some(self.validator.key()),
                ..DelegateConfig::default()
            },
        )?;

        emit!(RoundDelegated { series, id });

        Ok(())
    }
}

pub fn handler(ctx: Context<DelegateRound>, series: u8, id: u64) -> Result<()> {
    ctx.accounts.delegate_round(series, id)?;
    Ok(())
}

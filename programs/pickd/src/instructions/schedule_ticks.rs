use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;
use anchor_lang::solana_program::{
    instruction::{AccountMeta, Instruction},
    program::invoke_signed,
};
use bincode;
use ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID;
use magicblock_magic_program_api::args::ScheduleTaskArgs;
use magicblock_magic_program_api::instruction::MagicBlockInstruction;

#[event]
pub struct TicksScheduled {
    pub series: u8,
    pub id: u64,
    pub task_id: i64,
    pub iterations: i64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct ScheduleTicks<'info> {
    /// CHECK: used for CPI
    #[account()]
    pub magic_program: UncheckedAccount<'info>,

    #[account(mut)]
    pub payer: Signer<'info>,

    /// CHECK: used for CPI
    #[account(
            mut,
            seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
            bump
        )]
    pub round_account: UncheckedAccount<'info>,
    /// CHECK: used for CPI
    pub program: UncheckedAccount<'info>,
}

impl<'info> ScheduleTicks<'info> {
    pub fn schedule_ticks(&self, series: u8, id: u64, feeds: &[AccountInfo<'info>]) -> Result<()> {
        let (end_ts, round_series) = {
            let data = self.round_account.try_borrow_data()?;
            let round = RoundAccount::try_deserialize(&mut &data[..])?;
            require!(round.status == RoundStatus::Live, PickdError::RoundNotLive);
            require!(
                feeds.len() == round.apps.len(),
                PickdError::FeedCountMismatch
            );
            for (app, feed) in round.apps.iter().zip(feeds.iter()) {
                require_keys_eq!(feed.key(), app.feed, PickdError::InvalidFeed);
            }
            (round.end_ts, round.series)
        };
        let now = Clock::get()?.unix_timestamp;
        require!(now < end_ts, PickdError::RoundEnded);

        let remaining_ms = (end_ts - now)
            .checked_mul(1_000)
            .ok_or(PickdError::MathOverflow)?;
        let interval = TICK_INTERVALS_MS[round_series as usize];
        let iterations = remaining_ms / interval + 1;

        let round_key = self.round_account.key();
        let id_bytes: [u8; 8] = round_key.to_bytes()[..8]
            .try_into()
            .map_err(|_| PickdError::MathOverflow)?;
        let task_id = i64::from_le_bytes(id_bytes) & i64::MAX;

        let mut metas = Vec::with_capacity(1 + feeds.len());
        metas.push(AccountMeta::new(round_key, false));
        metas.extend(
            feeds
                .iter()
                .map(|f| AccountMeta::new_readonly(f.key(), false)),
        );

        let update_ix = Instruction {
            program_id: crate::ID,
            accounts: metas,
            data: anchor_lang::InstructionData::data(&crate::instruction::UpdatePrices {
                _series: series,
                _id: id,
            }),
        };

        let ix_data = bincode::serialize(&MagicBlockInstruction::ScheduleTask(ScheduleTaskArgs {
            task_id,
            execution_interval_millis: interval,
            iterations,
            instructions: vec![update_ix],
        }))
        .map_err(|err| {
            msg!("ERROR: failed to serialize args {:?}", err);
            ProgramError::InvalidArgument
        })?;

        let schedule_ix = Instruction::new_with_bytes(
            MAGIC_PROGRAM_ID,
            &ix_data,
            vec![
                AccountMeta::new(self.payer.key(), true),
                AccountMeta::new(round_key, false),
            ],
        );

        invoke_signed(
            &schedule_ix,
            &[
                self.payer.to_account_info(),
                self.round_account.to_account_info(),
            ],
            &[],
        )?;

        emit!(TicksScheduled {
            series,
            id,
            task_id,
            iterations
        });

        Ok(())
    }
}

pub fn handler<'info>(
    ctx: Context<'info, ScheduleTicks<'info>>,
    series: u8,
    id: u64,
) -> Result<()> {
    let feeds = ctx.remaining_accounts;
    ctx.accounts.schedule_ticks(series, id, feeds)?;
    Ok(())
}

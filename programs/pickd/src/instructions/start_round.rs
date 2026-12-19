use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{
    anchor::vrf,
    vrf::{
        self,
        instructions::{create_request_randomness_ix_const, RequestRandomnessParams},
        types::SerializableAccountMeta,
    },
};

#[event]
pub struct RoundStarted {
    pub series: u8,
    pub id: u64,
    pub started_ts: i64,
}

#[vrf]
#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct StartRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
            mut,
            seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
            bump = round_account.bump,
        )]
    pub round_account: Account<'info, RoundAccount>,

    /// CHECK: Oracle queue for  VRF
    #[account(
        mut,
        constraint =
            oracle_queue.key() == vrf::consts::DEFAULT_QUEUE ||                // Devnet
            oracle_queue.key() == vrf::consts::DEFAULT_TEST_QUEUE ||           // Local
            oracle_queue.key() == vrf::consts::DEFAULT_EPHEMERAL_QUEUE ||      // ER Devnet
            oracle_queue.key() == vrf::consts::DEFAULT_EPHEMERAL_TEST_QUEUE    // ER Local
    )]
    pub oracle_queue: UncheckedAccount<'info>,
}

impl<'info> StartRound<'info> {
    pub fn start_round(&mut self, feeds: &[AccountInfo<'info>]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round_key = self.round_account.key();

        let round = &mut self.round_account;
        require!(
            round.status == RoundStatus::Delegated,
            PickdError::RoundNotDelegated
        );
        require!(
            now < start_deadline(round.lock_ts, round.series),
            PickdError::StartDeadlinePassed
        );
        require!(
            feeds.len() == round.apps.len(),
            PickdError::FeedCountMismatch
        );

        for (app, feed) in round.apps.iter_mut().zip(feeds.iter()) {
            require_keys_eq!(feed.key(), app.feed, PickdError::InvalidFeed);

            match read_feed_price(feed, &app.feed) {
                Ok((price, publish_ts)) => {
                    app.start_price = price;
                    app.last_price = price;
                    app.last_price_ts = publish_ts;
                }
                Err(_) => {
                    app.start_price = 0;
                }
            }
        }

        round.started_ts = now;
        round.status = RoundStatus::Live;

        let params = RequestRandomnessParams {
            payer: self.payer.key(),
            oracle_queue: self.oracle_queue.key(),
            callback_program_id: crate::ID,
            callback_discriminator: crate::instruction::BoostCallback::DISCRIMINATOR.to_vec(),
            caller_seed: round_key.to_bytes(),
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: round_key,
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        };
        let ix = create_request_randomness_ix_const(params, PROGRAM_IDENTITY);
        self.invoke_signed_vrf(&self.payer.to_account_info(), &ix)?;

        emit!(RoundStarted {
            series: self.round_account.series,
            id: self.round_account.id,
            started_ts: now,
        });

        Ok(())
    }
}

pub fn handler<'info>(ctx: Context<'info, StartRound<'info>>, _series: u8, _id: u64) -> Result<()> {
    let feeds = ctx.remaining_accounts;
    ctx.accounts.start_round(feeds)?;
    Ok(())
}

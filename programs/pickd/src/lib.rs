pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::ephemeral;
use session_keys::{session_auth_or, SessionError};

pub use constants::*;
pub use error::*;
pub use instructions::*;
pub use state::*;

declare_id!("C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm");

#[ephemeral]
#[program]
pub mod pickd {
    use super::*;

    pub fn init_pickd(ctx: Context<InitPickd>, keeper: Pubkey) -> Result<()> {
        instructions::init_pickd::handler(ctx, keeper)
    }

    pub fn update_apps(
        ctx: Context<UpdateApps>,
        add: Vec<App>,
        remove: Vec<Pubkey>,
        done: bool,
    ) -> Result<()> {
        instructions::update_apps::handler(ctx, add, remove, done)
    }

    pub fn propose_authority(
        ctx: Context<ProposeAuthority>,
        pending_authority: Pubkey,
    ) -> Result<()> {
        instructions::propose_authority::handler(ctx, pending_authority)
    }

    pub fn accept_authority(ctx: Context<AcceptAuthority>) -> Result<()> {
        instructions::accept_authority::handler(ctx)
    }

    pub fn cancel_authority_transfer(ctx: Context<CancelAuthorityTransfer>) -> Result<()> {
        instructions::cancel_authority_transfer::handler(ctx)
    }

    pub fn set_keeper(ctx: Context<SetKeeper>, keeper: Pubkey) -> Result<()> {
        instructions::set_keeper::handler(ctx, keeper)
    }

    pub fn open_round(ctx: Context<OpenRound>, series: u8, id: u64) -> Result<()> {
        instructions::open_round::handler(ctx, series, id)
    }

    pub fn lock_round(ctx: Context<LockRound>, series: u8, id: u64) -> Result<()> {
        instructions::lock_round::handler(ctx, series, id)
    }

    pub fn delegate_round(ctx: Context<DelegateRound>, series: u8, id: u64) -> Result<()> {
        instructions::delegate_round::handler(ctx, series, id)
    }

    pub fn start_round<'info>(
        ctx: Context<'info, StartRound<'info>>,
        series: u8,
        id: u64,
    ) -> Result<()> {
        instructions::start_round::handler(ctx, series, id)
    }

    pub fn boost_callback(ctx: Context<BoostCallback>, randomness: [u8; 32]) -> Result<()> {
        instructions::boost_callback::handler(ctx, randomness)
    }

    pub fn update_prices<'info>(
        ctx: Context<'info, UpdatePrices<'info>>,
        _series: u8,
        _id: u64,
    ) -> Result<()> {
        instructions::update_prices::handler(ctx, _series, _id)
    }

    pub fn schedule_ticks<'info>(
        ctx: Context<'info, ScheduleTicks<'info>>,
        series: u8,
        id: u64,
    ) -> Result<()> {
        instructions::schedule_ticks::handler(ctx, series, id)
    }

    pub fn join_table(
        ctx: Context<JoinTable>,
        _series: u8,
        _id: u64,
        preset: u8,
        table_index: u32,
        picks: [u8; PICKS_PER_ENTRY],
        name: String,
    ) -> Result<()> {
        instructions::join_table::handler(ctx, _series, _id, preset, table_index, picks, name)
    }

    #[session_auth_or(
       ctx.accounts.player.key() == ctx.accounts.player_wallet.key(),
       PickdError::Unauthorized
   )]
    pub fn update_picks(
        ctx: Context<UpdatePicks>,
        _series: u8,
        _id: u64,
        _preset: u8,
        picks: [u8; PICKS_PER_ENTRY],
    ) -> Result<()> {
        instructions::update_picks::handler(ctx, _series, _id, _preset, picks)
    }

    pub fn end_round(ctx: Context<EndRound>, _series: u8, _id: u64) -> Result<()> {
        instructions::end_round::handler(ctx, _series, _id)
    }

    pub fn settle_table<'info>(
        ctx: Context<'info, SettleTable<'info>>,
        _series: u8,
        _id: u64,
        _preset: u8,
        _table_index: u32,
    ) -> Result<()> {
        instructions::settle_table::handler(ctx, _series, _id, _preset, _table_index)
    }

    pub fn claim(ctx: Context<Claim>, _series: u8, _id: u64, _preset: u8) -> Result<()> {
        instructions::claim::handler(ctx, _series, _id, _preset)
    }

    pub fn refund(ctx: Context<Refund>, _series: u8, _id: u64, _preset: u8) -> Result<()> {
        instructions::refund::handler(ctx, _series, _id, _preset)
    }

    pub fn abort_round(ctx: Context<AbortRound>, _series: u8, _id: u64) -> Result<()> {
        instructions::abort_round::handler(ctx, _series, _id)
    }

    pub fn abort_delegated_round(
        ctx: Context<AbortDelegatedRound>,
        _series: u8,
        _id: u64,
    ) -> Result<()> {
        instructions::abort_delegated_round::handler(ctx, _series, _id)
    }
}

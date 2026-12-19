use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;
use session_keys::{Session, SessionTokenV2};

#[event]
pub struct PicksUpdated {
    pub round: Pubkey,
    pub player: Pubkey,
    pub preset: u8,
    pub picks: [u8; PICKS_PER_ENTRY],
}

#[derive(Accounts, Session)]
#[instruction(series: u8, id: u64, preset: u8)]
pub struct UpdatePicks<'info> {
    pub player: Signer<'info>,

    #[account(
        mut,
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,

    #[account(
        mut,
        seeds = [ENTRY_SEED, round_account.key().as_ref(), &preset.to_le_bytes(), player_wallet.key().as_ref()],
        bump = entry_account.bump,
    )]
    pub entry_account: Account<'info, EntryAccount>,
    /// CHECK: for signer validation
    pub player_wallet: UncheckedAccount<'info>,
    #[session(
        signer = player,
        authority = player_wallet.key()
    )]
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

impl<'info> UpdatePicks<'info> {
    pub fn update_picks(&mut self, picks: [u8; PICKS_PER_ENTRY]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            self.round_account.status == RoundStatus::Open && now < self.round_account.lock_ts,
            PickdError::RoundNotOpen
        );

        self.round_account.validate_picks(&picks)?;

        let old = self.entry_account.picks;
        for &p in old.iter() {
            let app = &mut self.round_account.apps[p as usize];
            app.picks = app.picks.checked_sub(1).ok_or(PickdError::MathOverflow)?;
        }

        for &p in picks.iter() {
            let app = &mut self.round_account.apps[p as usize];
            app.picks = app.picks.checked_add(1).ok_or(PickdError::MathOverflow)?;
        }

        self.entry_account.picks = picks;

        emit!(PicksUpdated {
            round: self.round_account.key(),
            player: self.entry_account.player,
            preset: self.entry_account.preset,
            picks,
        });

        Ok(())
    }
}

pub fn handler(
    ctx: Context<UpdatePicks>,
    _series: u8,
    _id: u64,
    _preset: u8,
    picks: [u8; PICKS_PER_ENTRY],
) -> Result<()> {
    ctx.accounts.update_picks(picks)?;
    Ok(())
}

use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

#[event]
pub struct KeeperSet {
    pub keeper: Pubkey,
}

#[derive(Accounts)]
pub struct SetKeeper<'info> {
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
        has_one = authority @ PickdError::Unauthorized,
    )]
    pub pickd_account: Account<'info, PickdAccount>,
}

impl<'info> SetKeeper<'info> {
    pub fn set_keeper(&mut self, keeper: Pubkey) -> Result<()> {
        require!(keeper != Pubkey::default(), PickdError::InvalidKeeper);
        require!(keeper != self.pickd_account.keeper, PickdError::SameKeeper);
        self.pickd_account.keeper = keeper;
        emit!(KeeperSet { keeper });
        Ok(())
    }
}

pub fn handler(ctx: Context<SetKeeper>, keeper: Pubkey) -> Result<()> {
    ctx.accounts.set_keeper(keeper)
}

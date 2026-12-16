use anchor_lang::prelude::*;

use crate::{constants::*, error::*, state::*};

#[event]
pub struct AuthorityTransferAccepted {
    pub old_authority: Pubkey,
    pub new_authority: Pubkey,
}

#[derive(Accounts)]
pub struct AcceptAuthority<'info> {
    pub new_authority: Signer<'info>,
    #[account(
        mut,
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
        constraint = pickd_account.pending_authority == Some(new_authority.key()) @ PickdError::Unauthorized
    )]
    pub pickd_account: Account<'info, PickdAccount>,
}

impl<'info> AcceptAuthority<'info> {
    pub fn accept_authority(&mut self) -> Result<()> {
        emit!(AuthorityTransferAccepted {
            old_authority: self.pickd_account.authority,
            new_authority: self.new_authority.key()
        });

        self.pickd_account.authority = self.new_authority.key();
        self.pickd_account.pending_authority = None;

        Ok(())
    }
}

pub fn handler(ctx: Context<AcceptAuthority>) -> Result<()> {
    ctx.accounts.accept_authority()?;
    Ok(())
}

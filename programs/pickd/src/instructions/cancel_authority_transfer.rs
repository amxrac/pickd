use anchor_lang::prelude::*;

use crate::{constants::*, error::*, state::*};

#[event]
pub struct AuthorityTransferCancelled {
    pub authority: Pubkey,
    pub pending_authority: Pubkey,
}

#[derive(Accounts)]
pub struct CancelAuthorityTransfer<'info> {
    pub authority: Signer<'info>,
    #[account(
        mut,
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
        has_one = authority @ PickdError::Unauthorized,
        constraint = pickd_account.pending_authority.is_some() @ PickdError::NoPendingAuthority
    )]
    pub pickd_account: Account<'info, PickdAccount>,
}

impl<'info> CancelAuthorityTransfer<'info> {
    pub fn cancel_authority_transfer(&mut self) -> Result<()> {
        let pending_authority = self
            .pickd_account
            .pending_authority
            .take()
            .ok_or(PickdError::NoPendingAuthority)?;

        emit!(AuthorityTransferCancelled {
            authority: self.authority.key(),
            pending_authority,
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<CancelAuthorityTransfer>) -> Result<()> {
    ctx.accounts.cancel_authority_transfer()?;
    Ok(())
}

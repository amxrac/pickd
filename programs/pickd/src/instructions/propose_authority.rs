use anchor_lang::prelude::*;

use crate::{constants::*, error::*, state::*};

#[event]
pub struct AuthorityTransferProposed {
    pub authority: Pubkey,
    pub pending_authority: Pubkey,
}

#[derive(Accounts)]
pub struct ProposeAuthority<'info> {
    pub authority: Signer<'info>,
    #[account(
        mut,
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
        has_one = authority @ PickdError::Unauthorized,
    )]
    pub pickd_account: Account<'info, PickdAccount>,
}

impl<'info> ProposeAuthority<'info> {
    pub fn propose_authority(&mut self, pending_authority: Pubkey) -> Result<()> {
        require!(
            pending_authority != self.authority.key(),
            PickdError::InvalidAuthority
        );
        require!(
            pending_authority != Pubkey::default(),
            PickdError::InvalidAuthority
        );
        self.pickd_account.pending_authority = Some(pending_authority);

        emit!(AuthorityTransferProposed {
            authority: self.authority.key(),
            pending_authority
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<ProposeAuthority>, pending_authority: Pubkey) -> Result<()> {
    ctx.accounts.propose_authority(pending_authority)?;
    Ok(())
}

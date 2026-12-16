use crate::{constants::*, error::*, program::Pickd, state::*};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};
use std::array::from_fn;

#[derive(Accounts)]
pub struct InitPickd<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = PickdAccount::DISCRIMINATOR.len() + PickdAccount::INIT_SPACE,
        seeds = [PICKD_SEED],
        bump
    )]
    pub pickd_account: Account<'info, PickdAccount>,

    #[account(
        mint::token_program = token_program,
        mint::decimals = 6,
    )]
    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(
        init,
        payer = authority,
        associated_token::mint = usdc_mint,
        associated_token::authority = pickd_account,
        associated_token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ PickdError::InvalidProgramData)]
    pub program: Program<'info, Pickd>,

    #[account(constraint = program_data.upgrade_authority_address == Some(authority.key()) @ PickdError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

impl<'info> InitPickd<'info> {
    pub fn init_pickd(&mut self, keeper: Pubkey, bumps: &InitPickdBumps) -> Result<()> {
        require!(keeper != Pubkey::default(), PickdError::InvalidKeeper);
        self.pickd_account.set_inner(PickdAccount {
            authority: self.authority.key(),
            keeper,
            usdc_mint: self.usdc_mint.key(),
            series: from_fn(|_| Series {
                next_round_id: 1,
                last_locked_round_id: 0,
                last_counts: Vec::new(),
            }),
            apps: Vec::new(),
            editing: false,
            pending_authority: None,
            bump: bumps.pickd_account,
        });

        Ok(())
    }
}

pub fn handler(ctx: Context<InitPickd>, keeper: Pubkey) -> Result<()> {
    ctx.accounts.init_pickd(keeper, &ctx.bumps)?;
    Ok(())
}

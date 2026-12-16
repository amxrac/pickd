use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct UpdateApps<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(
        mut,
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
        has_one = authority @ PickdError::Unauthorized,
    )]
    pub pickd_account: Account<'info, PickdAccount>,
}

impl<'info> UpdateApps<'info> {
    pub fn update_apps(&mut self, add: Vec<App>, remove: Vec<Pubkey>, done: bool) -> Result<()> {
        let apps = &mut self.pickd_account.apps;
        for mint in remove.iter() {
            let len_before = apps.len();
            apps.retain(|a| a.mint != *mint);
            require!(apps.len() < len_before, PickdError::AppNotFound);
        }

        for app in add.into_iter() {
            require!(
                !apps
                    .iter()
                    .any(|a| a.mint == app.mint || a.feed == app.feed),
                PickdError::DuplicateApp
            );
            require!(apps.len() < MAX_APPS, PickdError::AppListFull);
            apps.push(app);
        }

        self.pickd_account.editing = !done;

        Ok(())
    }
}

pub fn handler(
    ctx: Context<UpdateApps>,
    add: Vec<App>,
    remove: Vec<Pubkey>,
    done: bool,
) -> Result<()> {
    ctx.accounts.update_apps(add, remove, done)?;
    Ok(())
}

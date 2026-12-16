pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm");

#[program]
pub mod pickd {
    use super::*;

    pub fn init_pickd(ctx: Context<InitPickd>) -> Result<()> {
        instructions::init_pickd::handler(ctx)
    }

    pub fn update_apps(
        ctx: Context<UpdateApps>,
        add: Vec<App>,
        remove: Vec<Pubkey>,
        done: bool,
    ) -> Result<()> {
        instructions::update_apps::handler(ctx, add, remove, done)
    }
}

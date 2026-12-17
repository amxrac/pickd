use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct UpdatePrices<'info> {
    #[account(
        mut,
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,
}

impl<'info> UpdatePrices<'info> {
    pub fn update_prices(&mut self, feeds: &[AccountInfo<'info>]) -> Result<()> {
        let round = &mut self.round_account;
        let now = Clock::get()?.unix_timestamp;

        if round.status != RoundStatus::Live || now >= round.end_ts {
            return Ok(());
        }

        require!(
            feeds.len() == round.apps.len(),
            PickdError::FeedCountMismatch
        );

        for (app, feed) in round.apps.iter_mut().zip(feeds.iter()) {
            require_keys_eq!(feed.key(), app.feed, PickdError::InvalidFeed);
            if let Ok((price, publish_ts)) = read_feed_price(feed, &app.feed) {
                require!(publish_ts > app.last_price_ts, PickdError::StalePrice);
                app.last_price = price;
                app.last_price_ts = publish_ts;
            }
        }

        Ok(())
    }
}

pub fn handler<'info>(
    ctx: Context<'info, UpdatePrices<'info>>,
    _series: u8,
    _id: u64,
) -> Result<()> {
    let feeds = ctx.remaining_accounts;
    ctx.accounts.update_prices(feeds)?;
    Ok(())
}

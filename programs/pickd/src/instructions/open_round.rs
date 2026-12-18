use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

#[event]
pub struct RoundOpened {
    pub series: u8,
    pub id: u64,
    pub lock_ts: i64,
    pub end_ts: i64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64)]
pub struct OpenRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [PICKD_SEED],
        bump = pickd_account.bump,
    )]
    pub pickd_account: Account<'info, PickdAccount>,
    #[account(
        init,
        payer = payer,
        space = RoundAccount::DISCRIMINATOR.len() + RoundAccount::INIT_SPACE,
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump
    )]
    pub round_account: Account<'info, RoundAccount>,
    pub system_program: Program<'info, System>,
}

impl<'info> OpenRound<'info> {
    pub fn open_round(&mut self, series: u8, id: u64, bumps: &OpenRoundBumps) -> Result<()> {
        require!((series as usize) < SERIES_COUNT, PickdError::InvalidSeries);

        let pickd_account = &self.pickd_account;
        require!(!pickd_account.editing, PickdError::EditingInProgress);
        require!(pickd_account.apps.len() >= 3, PickdError::NotEnoughApps);

        let series_data = &pickd_account.series[series as usize];
        require!(id == series_data.next_round_id, PickdError::InvalidRoundId);

        if id > 1 {
            require!(
                series_data.last_locked_round_id == id - 1,
                PickdError::PreviousRoundNotLocked
            );
        }

        let now = Clock::get()?.unix_timestamp;
        let len = ROUND_LENGTHS[series as usize];
        let lock_ts = now + len;
        let end_ts = lock_ts + len;

        let apps = price_apps(&pickd_account.apps, &series_data.last_counts);

        self.round_account.set_inner(RoundAccount {
            keeper: pickd_account.keeper,
            series,
            id,
            lock_ts,
            end_ts,
            started_ts: 0,
            apps,
            boosted: None,
            status: RoundStatus::Open,
            open_table: [0; LEAGUE_COUNT],
            playable_tables: 0,
            bump: bumps.round_account,
        });

        self.pickd_account.series[series as usize].next_round_id = id + 1;

        emit!(RoundOpened {
            series,
            id,
            lock_ts,
            end_ts
        });

        Ok(())
    }
}

fn price_apps(apps: &[App], last_counts: &[AppCount]) -> Vec<RoundApp> {
    let counts: Vec<u32> = apps
        .iter()
        .map(|a| {
            last_counts
                .iter()
                .find(|c| c.mint == a.mint)
                .map(|c| c.count)
                .unwrap_or(0)
        })
        .collect();

    let n = apps.len();
    let mut prices = vec![EQUAL_PRICE; n];

    if counts.iter().any(|&c| c > 0) {
        let mut order: Vec<usize> = (0..n).collect();
        order.sort_by(|&a, &b| counts[b].cmp(&counts[a]));

        let top = n * TIER_PERCENTS[0] / 100;
        let second = top + n * TIER_PERCENTS[1] / 100;
        let third = second + n * TIER_PERCENTS[2] / 100;

        for (rank, &i) in order.iter().enumerate() {
            prices[i] = if counts[i] == 0 {
                TIER_PRICES[3]
            } else if rank < top {
                TIER_PRICES[0]
            } else if rank < second {
                TIER_PRICES[1]
            } else if rank < third {
                TIER_PRICES[2]
            } else {
                TIER_PRICES[3]
            };
        }
    }

    apps.iter()
        .zip(prices)
        .map(|(a, cost)| RoundApp {
            mint: a.mint,
            feed: a.feed,
            cost,
            picks: 0,
            start_price: 0,
            last_price: 0,
            last_price_ts: 0,
            end_price: 0,
        })
        .collect()
}

pub fn handler(ctx: Context<OpenRound>, series: u8, id: u64) -> Result<()> {
    ctx.accounts.open_round(series, id, &ctx.bumps)?;
    Ok(())
}

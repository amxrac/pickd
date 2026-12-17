use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::vrf::consts::program_identity_pubkey;

#[constant]
pub const PICKD_SEED: &[u8] = b"pickd";
pub const ROUND_SEED: &[u8] = b"round";
pub const PROGRAM_IDENTITY: Pubkey = program_identity_pubkey(&crate::ID);
pub const PRICE_ORACLE_PROGRAM_ID: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
pub const ER_VALIDATOR: Pubkey = pubkey!("MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e");
pub const ROUND_LENGTHS: [i64; SERIES_COUNT] = [600, 3_600, 86_400];
pub const START_GRACES: [i64; SERIES_COUNT] = [120, 300, 900];
pub const TIER_PERCENTS: [usize; 3] = [20, 30, 30];
pub const TIER_PRICES: [u8; 4] = [25, 15, 10, 5];
pub const TICK_INTERVALS_MS: [i64; SERIES_COUNT] = [1_000, 1_000, 5_000];
pub const SERIES_COUNT: usize = 3;
pub const MAX_APPS: usize = 25;
pub const PICKS_PER_ENTRY: usize = 3;
pub const LEAGUE_COUNT: usize = 3;
pub const MAX_RETURN_BPS: i128 = 10_000;
pub const BPS: i128 = 10_000;
pub const MAX_PRICE_AGE_SECONDS: u64 = 60;
pub const BUDGET: u16 = 50;
pub const EQUAL_PRICE: u8 = 10;

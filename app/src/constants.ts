import type { IconName } from "./components/Icon";

type SeriesInfo = {
  key: string;
  name: string;
  icon: IconName;
  timing: string;
  joinSecs: number;
  soonSecs: number;
  staleSecs: number;
};

export const SERIES = [
  {
    key: "sprint",
    name: "Sprint",
    icon: "timer",
    timing: "Join within 10 min · scored over the next 10 min",
    joinSecs: 600,
    soonSecs: 60,
    staleSecs: 30,
  },
  {
    key: "hourly",
    name: "Hourly",
    icon: "clock",
    timing: "Join within the hour · scored over the next hour",
    joinSecs: 3_600,
    soonSecs: 300,
    staleSecs: 60,
  },
  {
    key: "daily",
    name: "Daily",
    icon: "sun",
    timing: "Join today · scored over the next 24 h",
    joinSecs: 86_400,
    soonSecs: 300,
    staleSecs: 120,
  },
] as const satisfies readonly SeriesInfo[];

export type SeriesKey = (typeof SERIES)[number]["key"];

export const LEAGUES = [
  {
    key: "bronze",
    name: "Bronze",
    fee: 5_000_000n,
    tierVar: "--c-tier-bronze",
  },
  {
    key: "silver",
    name: "Silver",
    fee: 15_000_000n,
    tierVar: "--c-tier-silver",
  },
  { key: "gold", name: "Gold", fee: 25_000_000n, tierVar: "--c-tier-gold" },
] as const;

export type LeagueKey = (typeof LEAGUES)[number]["key"];

export const SEATS = 5;
export const MIN_PLAYERS = 2;
export const MIN_RANKED_TABLES = 5;
export const PICKS_PER_ENTRY = 3;
export const MAX_ACTIVE_ENTRIES = 18;
export const BUDGET = 50;
export const NAME_MAX_BYTES = 32;

export const SESSION_TOP_UP_LAMPORTS = 2_000_000;

export const FAUCETS = {
  usdc: "https://faucet.circle.com",
  sol: "https://faucet.solana.com",
};

import type { IconName } from "./components/Icon";

type SeriesInfo = {
  key: string;
  name: string;
  icon: IconName;
  timing: string;
  joinSecs: number;
  soonSecs: number;
};

export const SERIES = [
  {
    key: "sprint",
    name: "Sprint",
    icon: "timer",
    timing: "10 min join · 10 min live",
    joinSecs: 600,
    soonSecs: 60,
  },
  {
    key: "hourly",
    name: "Hourly",
    icon: "clock",
    timing: "1 h join · 1 h live",
    joinSecs: 3_600,
    soonSecs: 300,
  },
  {
    key: "daily",
    name: "Daily",
    icon: "sun",
    timing: "1 day join · 1 day live",
    joinSecs: 86_400,
    soonSecs: 300,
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

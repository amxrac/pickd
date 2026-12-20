import type { PublicKey } from "@solana/web3.js";
import apps from "@shared/apps.json";

export type AppInfo = {
  ticker: string;
  name: string;
  color: string;
};

const HUES = [262, 18, 160, 300, 200, 40, 120, 340, 230, 80];
const color = (i: number) => `oklch(0.52 0.11 ${HUES[i % HUES.length]})`;

const titleCase = (s: string) =>
  s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

const byMint = new Map<string, AppInfo>(
  apps.map((a, i) => [
    a.mint,
    {
      ticker: a.symbol.split(".")[1].split("/")[0],
      name: titleCase(a.description.split(" / ")[0]),
      color: color(i),
    },
  ]),
);

export function appInfo(mint: PublicKey, roundIndex: number): AppInfo {
  const known = byMint.get(mint.toBase58());
  if (known) return known;
  const short = `${mint.toBase58().slice(0, 4)}…`;
  return {
    ticker: short,
    name: `Unlisted app ${short}`,
    color: color(roundIndex),
  };
}

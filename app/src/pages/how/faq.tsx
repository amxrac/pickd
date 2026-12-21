import type { ReactNode } from "react"
import { config } from "../../config"
import {
  BUDGET,
  FAUCETS,
  LEAGUES,
  MAX_ACTIVE_ENTRIES,
  MIN_PLAYERS,
  MIN_RANKED_TABLES,
  PICKS_PER_ENTRY,
  SEATS,
  SERIES,
  SESSION_TOP_UP_LAMPORTS,
} from "../../constants"
import { formatFee, formatUsdc, spokenDuration, shortDuration } from "../../format"

export type FaqItem = { id: string; q: string; a: ReactNode }
export type FaqGroup = { id: string; title: string; items: FaqItem[] }

export const FAQ_ALIASES: Record<string, string> = { claim: "payouts", "doors-lock": "lock" }

const num = (value: ReactNode) => <span className="num">{value}</span>
const ext = (href: string, text: string) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {text}
  </a>
)

const [bronze, silver, gold] = LEAGUES
const fullSilverPot = silver.fee * BigInt(SEATS)
const threeWayShare = gold.fee / 3n
const sessionSol = SESSION_TOP_UP_LAMPORTS / 1_000_000_000
const staleWindows = new Intl.ListFormat("en", { type: "disjunction" }).format(
  SERIES.map((s) => `${spokenDuration(s.staleSecs)} (${s.name})`),
)

export const FAQ: FaqGroup[] = [
  {
    id: "timing",
    title: "Rounds & timing",
    items: [
      {
        id: "round-length",
        q: "How long are rounds?",
        a: (
          <>
            <ul className="faq-list">
              {SERIES.map((s) => (
                <li key={s.key}>
                  <b>{s.name}:</b> {num(shortDuration(s.joinSecs))} to join, then {num(shortDuration(s.joinSecs))} live.
                </li>
              ))}
            </ul>
            The next round opens as soon as one locks.
          </>
        ),
      },
      { id: "change-picks", q: "Can I change my picks?", a: "Yes, until picks lock. Your league and name can’t be changed after joining." },
      {
        id: "quick-edits",
        q: "What are quick edits?",
        a: (
          <>
            Joining a table also turns on quick edits: a temporary session key that lets you change picks before lock
            without a wallet pop-up each time. It can only edit your picks for that round, and it expires at lock. Your
            wallet sends it {num(sessionSol)} devnet SOL to pay its own network fees.
          </>
        ),
      },
      { id: "lock", q: "What does “picks lock” mean?", a: "Entries close and picks freeze. The round goes live soon after." },
    ],
  },
  {
    id: "tables",
    title: "Tables & leagues",
    items: [
      {
        id: "seating",
        q: "How are tables filled?",
        a: (
          <>
            You’re seated at the next open table in your league, up to {num(SEATS)} players.
          </>
        ),
      },
      {
        id: "multi",
        q: "Can I play more than one table?",
        a: (
          <>
            Yes: one entry per league in each round. Rounds overlap (the next one opens when the current one locks), so
            you can hold up to {num(MAX_ACTIVE_ENTRIES)} active entries at once.
          </>
        ),
      },
      {
        id: "not-full",
        q: "What if my table doesn’t fill?",
        a: (
          <>
            A table needs at least {num(MIN_PLAYERS)} players at lock. With fewer, every fee is refunded in full,
            automatically. If a refund hasn’t arrived, My entries shows a Refund now button.
          </>
        ),
      },
    ],
  },
  {
    id: "costs",
    title: "Costs & credits",
    items: [
      {
        id: "credits",
        q: "What are credits?",
        a: (
          <>
            A per-entry budget of {num(BUDGET)} for your {num(PICKS_PER_ENTRY)} picks. They aren’t money.
          </>
        ),
      },
      {
        id: "credits-score",
        q: "Do credits affect my score?",
        a: (
          <>
            No. Your score is purely the price changes: each pick capped at {num("±100%")}, and the boosted app counts ×2
            only if it ends up. Credits only matter indirectly: they stop everyone from picking the three most popular
            tokens.
          </>
        ),
      },
      {
        id: "app-costs",
        q: "Why do tokens cost different amounts?",
        a: (
          <>
            Costs come from last round’s picks: the most-picked {num("20%")} of tokens cost {num("25")}, the next{" "}
            {num("30%")} cost {num("15")}, the next {num("30%")} cost {num("10")}, and the rest cost {num("5")}. Tokens nobody
            picked cost {num("5")}. If last round had no picks, every app costs {num("10")}.
          </>
        ),
      },
      {
        id: "pay",
        q: "What do I pay?",
        a: (
          <>
            The league fee in test USDC ({bronze.name} {num(formatFee(bronze.fee))}, {silver.name}{" "}
            {num(formatFee(silver.fee))}, {gold.name} {num(formatFee(gold.fee))} tUSDC), plus a small devnet SOL
            network fee and rent (see below).
          </>
        ),
      },
      {
        id: "rent",
        q: "What is rent?",
        a: (
          <>
            Solana charges a small deposit in SOL, called rent, to create accounts. Joining creates your entry account.
            If you’re the first player at a new table, you also create the table and its vault (the token account that
            holds the pot). Your first game in each league also creates your stats account.
          </>
        ),
      },
      {
        id: "fee",
        q: "Is there a fee on winnings?",
        a: (
          <>
            No. The winner takes the whole pot. A full {silver.name} table pots {num(formatUsdc(fullSilverPot))}{" "}
            tUSDC, and the winner receives all {num(formatUsdc(fullSilverPot))}.
          </>
        ),
      },
    ],
  },
  {
    id: "winning",
    title: "Winning & payouts",
    items: [
      { id: "winner", q: "How is the winner decided?", a: "Highest score at your table wins the whole pot (league fee × players)." },
      {
        id: "ties",
        q: "What about ties?",
        a: (
          <>
            Tied players split the pot equally. Shares are cut, never rounded up, so three winners of a{" "}
            {num(formatUsdc(gold.fee))} pot each get {num(formatUsdc(threeWayShare))}.
          </>
        ),
      },
      {
        id: "payouts",
        q: "Do I need to claim?",
        a: "No. Winnings and refunds are sent to your wallet automatically once the table settles, usually within a few minutes. If one hasn’t arrived, My entries shows a Claim now or Refund now button.",
      },
      { id: "no-start", q: "What if a round never starts?", a: "Every entry in it is refunded automatically." },
    ],
  },
  {
    id: "scoring-faq",
    title: "Prices & boost",
    items: [
      {
        id: "stale",
        q: "What if an app’s price stops updating?",
        a: (
          <>
            If an app’s price hasn’t updated in the {staleWindows} before the round ends, that pick scores {num("0%")}.
            The live table warns you while a price is paused. If an
            app’s price isn’t available when the round starts, that pick counts {num("0%")} for everyone who picked it.
          </>
        ),
      },
      {
        id: "no-boost",
        q: "What if there’s no boost?",
        a: "If the random draw doesn’t arrive before the round ends, there’s no boost that round and every pick counts once.",
      },
      {
        id: "boost",
        q: "How is the boost chosen?",
        a: "After picks lock, one app is drawn at random using MagicBlock's verifiable randomness (VRF). No one can know or change the draw in advance, and it can be checked on-chain.",
      },
      { id: "prices", q: "Where do prices come from?", a: "MagicBlock's real-time pricing oracle, which publishes Pyth Lazer price feeds on a MagicBlock ephemeral rollup. The program reads them every few seconds during a round." },
    ],
  },
  {
    id: "board",
    title: "Leaderboard",
    items: [
      {
        id: "ranking",
        q: "How is the leaderboard ranked?",
        a: (
          <>
            By rating, per league: {num("(wins + 1) ÷ (tables + 5)")}. It’s your win rate, adjusted so a few lucky tables
            don’t top the list. You’re ranked after {num(MIN_RANKED_TABLES)} tables in a league. Newer players are
            hidden unless you turn on “Show new players”.
          </>
        ),
      },
    ],
  },
  {
    id: "tech",
    title: "Fairness & tech",
    items: [
      { id: "results", q: "Who decides results?", a: "The Pickd program on Solana. It scores every pick from the oracle prices and pays the winners itself. Every step is an on-chain transaction anyone can check on Solana Explorer." },
      {
        id: "source",
        q: "Is it open source?",
        a: (
          <>
            Yes. {ext(config.repoUrl, "See the code on GitHub")}.
          </>
        ),
      },
      {
        id: "report",
        q: "How do I report an issue?",
        a: (
          <>
            {ext(`${config.repoUrl}/issues/new`, "Open an issue on GitHub")}. Include your wallet address, the
            round (for example Hourly #143) and the transaction link if you have one.
          </>
        ),
      },
    ],
  },
  {
    id: "wallet",
    title: "Wallet & test funds",
    items: [
      { id: "network", q: "Which network?", a: "Solana devnet only." },
      {
        id: "test-usdc",
        q: "How do I get test USDC?",
        a: (
          <>
            From {ext(FAUCETS.usdc, "Circle’s faucet")} (choose Solana Devnet). Devnet SOL for network fees from{" "}
            {ext(FAUCETS.sol, "faucet.solana.com")}.
          </>
        ),
      },
      {
        id: "sign-twice",
        q: "Why might my wallet ask to sign more than once?",
        a: "Some actions, like re-seating you when a table fills while you sign, send a second transaction.",
      },
    ],
  },
  {
    id: "disclaimer",
    title: "Disclaimer",
    items: [
      {
        id: "real-money",
        q: "Is this real money?",
        a: "No. This is a devnet demo using test USDC with no value.",
      },
    ],
  },
]

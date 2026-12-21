# Pickd

Fantasy contests built around Solana tokens. Join a table, draft 3 tokens within a credit budget, and score on their live price moves. The top score at the table takes the pot. Results are settled on-chain and payouts are sent automatically.


![Pickd lobby](docs/pickd-lobby.png)


**Try it:** https://pickd-app.pages.dev 

**Program ID:** [`C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm`](https://explorer.solana.com/address/C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm?cluster=devnet)

**Keeper health:** https://pickd-api.amxra.workers.dev/health

> Devnet only. Pots use test USDC with no real value.

Built for MagicBlock Solana Blitz v11 - Play the Market: Entertainment Finance

## How a round works

1. **Pick a series:** Sprint (10 min to join, 10 min live), Hourly (1 hr to join, 1 hr live) or Daily (24 hr to join, 24 hr live). A new round opens the moment the previous one locks, so every series always has one round taking entries and one live.
2. **Pick a league:** Bronze (5 tUSDC), Silver (15) or Gold (25). You're seated automatically at a table of up to 5 players.
3. **Draft 3 tokens:** within a budget of 50 credits. Costs follow popularity: the most-picked 20% of tokens last round cost 25, the next 30% cost 15, the next 30% cost 10, and the rest cost 5. Picks can be changed until lock, without a wallet popup.
4. **Score on price moves:** At lock, the round moves to a MagicBlock Ephemeral Rollup and begins tracking live prices through Pyth Lazer price feeds. One token is drawn at random as the round's boost.
5. **Get paid:** When the round ends, the program settles each table and the top score takes the whole pot. Winnings (or refunds) arrive in your wallet automatically.

### Scoring

- Each pick scores its token's % price change from round start to round end, capped at ±100%.
- The boosted token counts ×2, but only if it ends up (max +200%).
- Your score is the sum of your 3 picks. Ties split the pot equally (shares are truncated, never rounded up).
- If a token's price hasn't updated in the last 30 s (Sprint), 1 min (Hourly) or 2 min (Daily) of the round, that pick scores 0%. A token with no price at the start also counts 0%.

### Refunds

- A table needs at least 2 players at lock. Otherwise every fee at that table is refunded in full.
- If a round can't be started in time, it's called off and every entry is refunded.

### Leaderboard

Players are ranked within each league by rating: (wins + 1) ÷ (tables + 5). This adjusted win rate prevents players with only a few lucky results from dominating the leaderboard. Players are ranked after playing at least 5 tables.

## Live demo flow

1. Get devnet SOL from a [faucet](https://faucet.solana.com) and test USDC from Circle's [faucet](https://faucet.circle.com) (Solana Devnet).
2. Open the app, select the **Sprint** series and join a league table. Join the same table with a second wallet so the round has two players.
3. Change a pick before lock: no wallet popup (quick edits are enabled via a session key).
4. At lock, open the table. Prices start updating live, and the boost is revealed.
5. After 10 minutes, the round ends. The table settles and the winner receives the payout automatically. Check **My entries**, **Notifications** and the payout on **[Solana Explorer](https://explorer.solana.com/?cluster=devnet)**.

## Architecture
```mermaid
flowchart LR
  subgraph Browser
    UI[React app<br/>Cloudflare Pages]
  end
  subgraph Cloudflare
    W[Worker: keeper + API<br/>cron every minute]
    DB[(D1<br/>notifications)]
  end
  subgraph Solana devnet
    P[pickd program]
    T[Tables, entries,<br/>vaults, stats]
  end
  subgraph MagicBlock ER
    R[Delegated round<br/>live prices]
    O[Pricing oracle feeds]
    V[VRF]
  end

  UI -- join, edit picks,<br/>claim/refund --> P
  UI -- read accounts --> T
  UI -- live round --> R
  UI -- notifications --> W
  W -- open, lock, delegate,<br/>settle, pay --> P
  W -- start, ticks, end --> R
  W --> DB
  P --- T
  P -- delegate / commit<br/>undelegate --> R
  O -- prices --> R
  V -- boost callback --> R
```

A round's life:

| Phase             | Where       | Instruction                                                 | Who                                           |
| ----------------- | ----------- | ----------------------------------------------------------- | --------------------------------------------- |
| Open              | Devnet      | `open_round`                                                | Keeper (anyone)                               |
| Join / edit picks | Devnet      | `join_table`, `update_picks`                                | Player (session key for edits)                |
| Lock              | Devnet      | `lock_round` (+ `open_round` for the next round)            | Keeper (anyone)                               |
| Move to the ER    | Devnet → ER | `delegate_round`                                            | Keeper (anyone)                               |
| Start             | ER          | `start_round` (start prices, VRF request), `schedule_ticks` | Keeper (anyone)                               |
| Live              | ER          | `update_prices` (scheduled task), `boost_callback` (VRF)    | MagicBlock                                    |
| End               | ER → devnet | `end_round` (final prices, commit and undelegate)           | Keeper (anyone)                               |
| Settle and pay    | Devnet      | `settle_table`, `claim`, `refund`                           | Keeper (anyone). Players can also claim themselves |
| Recovery          | Devnet / ER | `abort_round`, `abort_delegated_round`                      | Anyone, after the start deadline              |

Every lifecycle instruction is **permissionless**: its outcome is fully determined by time and on-chain state, so anyone can run it if the keeper is down. No admin decides results.

## How Solana is used

- **The pickd program** (Anchor) holds persistent game state. Config, rounds (with a snapshot of the token list and costs), tables, entries, per-table USDC vaults and per-league player stats.
- **Entry fees** are transferred into a vault owned by the table's PDA. Payouts and refunds come out of it, signed by the program.
- **Scoring and settlement** happen on-chain. The program computes every score from the oracle prices and records the winners.
- **Player stats** (tables played, wins, total won) are stored in on-chain accounts and used to populate the leaderboard.
- **Test USDC** is Circle's Solana Devnet USDC: (`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`).

## How MagicBlock is used

- **Ephemeral Rollups:** At lock, the round account is delegated to the ER (`devnet-eu`, validator `MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e`). Prices update there every 1 s (Sprint, Hourly) or 5 s (Daily) with no base-layer fees. At the end, `end_round` commits the final state and undelegates the round back to devnet for settlement.
- **Real-time pricing oracle:** Prices come from MagicBlock's pricing oracle (Pyth Lazer feeds), read on the Ephemeral Rollup.
- **Scheduled tasks (cranks):** `schedule_ticks` registers a task that calls `update_prices` on the ER for the rest of the round.
- **VRF:** `start_round` requests randomness from the ephemeral queue; `boost_callback` picks the boosted token. A draw that arrives after the round ends is ignored.
- **Session keys:** Joining also creates a session token (gum session keys, V2), so picks can be edited until lock without a wallet popup.

## Tech stack

| Part | Stack |
|---|---|
| Program |  Rust, Anchor, MagicBlock Ephemeral Rollups SDK, Session Keys |
| Keeper and API | Cloudflare Worker (TypeScript), Hono, `@solana/kit` with a Codama-generated client, D1 |
| App | React, Vite, React Router, TanStack Query, Solana wallet adapter, Anchor TS client, `@magicblock-labs/gum-sdk`, Cloudflare Pages |
| Scripts | TypeScript (tsx), Anchor TS client |

## Repository layout

```
programs/pickd/      Anchor program
shared/              IDL, generated Kit client (Codama), token list (apps.json)
scripts/             init, update-apps, status scripts
worker/              keeper (cron) + HTTP API (Hono) + D1 migrations
app/                 React frontend
```

## The keeper

A Cloudflare Worker runs every minute. For each series, it opens and locks rounds, delegates and starts them on the ER in the same run to meet the start deadline, ends them, then settles tables and processes winner payouts and refunds. It caps its workload per run to stay within the Workers Free plan and records notification events (results, paid, refunded) in D1.

HTTP endpoints:
- `GET /health`: last keeper run, transactions sent, error count, keeper SOL balance
- `GET /notifications?wallet=<address>&since_id=<id>`: notification events for a wallet

## Running it

Each component has an .env.example file listing its required environment variables. Copy it to .env (or .env.production for the app) and fill in the appropriate values before running the commands.

### Program
```bash
anchor build
anchor deploy --provider.cluster devnet
cp target/idl/pickd.json shared/idl/      # then regenerate the client:
cd shared && npm run codama
```

### Scripts (`scripts/`)
```bash
# .env: ANCHOR_PROVIDER_URL, ANCHOR_WALLET, KEEPER_KEY (keeper public key), ER_RPC_URL
npm run init          # create the config account (once)
npm run update-apps   # sync the token list from apps.json (use --dry-run to preview)
npm run status        # config, keeper balance, current rounds and tables
```

### Worker (`worker/`)
```bash
npx wrangler d1 migrations apply pickd --remote
npx wrangler secret put KEEPER_SECRET_KEY     # keeper keypair (JSON array)
npx wrangler secret put HELIUS_RPC_URL        # devnet RPC
npm run deploy
```
Vars in `wrangler.jsonc`: `ER_RPC_URL`, `DRY_RUN`, `ALLOWED_ORIGINS`.

### App (`app/`)
```bash
# .env.production: VITE_RPC_URL, VITE_ER_RPC_URL, VITE_WORKER_URL, VITE_REPO_URL
npm run dev
npm run deploy
```

## Addresses (devnet)

| What                     | Address                                        |
| ------------------------ | ---------------------------------------------- |
| Program                  | `C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm`                                 |
| Config                   | `21Q6vXofr8UBi7Bb4aEz7uA6BjWdh2cN6CEo62EazzPo` |
| Keeper                   | `3Xp2pgthu41jBc5zy9bwf3m7om5qxtzKruivBTCFgQC8` |
| USDC (Circle devnet)     | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| ER validator (devnet-eu) | `MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e`  |
| Pricing oracle program   | `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`  |


## Roadmap

- More tokens, and a broader token list as oracle coverage grows.
- Claim winnings as any token (via Jupiter).
- Private and custom tables.
- Mainnet, after an audit, with real USDC.

## Disclaimer

Pickd is a devnet demo. Pots use test USDC with no value. The program hasn't been audited. Nothing here is financial advice.

## License
MIT. See [LICENSE](LICENSE).

import { useWallet } from "@solana/wallet-adapter-react"
import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { ConnectDialog } from "../../components/ConnectDialog"
import { Icon } from "../../components/Icon"
import { useToast } from "../../components/toast-context"
import { LEAGUES, SERIES } from "../../constants"
import { useNow } from "../../useNow"
import { LeagueCard } from "./LeagueCard"
import { RoundCard } from "./RoundCard"
import { NotInitialisedError, openPhase, soonestSeries, useLobby, useStartRound, type Phase } from "./useLobby"
import s from "./Lobby.module.css"

type Prompt = null | "join" | "start"

export function Lobby() {
  const { data, error, isPending, refetch } = useLobby()
  const { publicKey } = useWallet()
  const now = useNow()
  const toast = useToast()
  const { state: startState, start } = useStartRound()
  const [prompt, setPrompt] = useState<Prompt>(null)
  const [params, setParams] = useSearchParams()

  const fromUrl = SERIES.findIndex((x) => x.key === params.get("series"))
  const series = fromUrl >= 0 ? fromUrl : data ? soonestSeries(data, now) : 0
  const current = data?.series[series]
  const open = current?.open ?? null
  const phase: Phase = current ? openPhase(series, current.open, now) : "none"

  usePhaseToasts(series, open?.id ?? null, phase)

  useEffect(() => {
    if (fromUrl < 0 && data) setParams({ series: SERIES[series].key }, { replace: true })
  }, [fromUrl, data, series, setParams])

  useEffect(() => {
    if (error) console.error(error)
  }, [error])

  const onStart = async () => {
    if (!current) return
    if (!publicKey) return setPrompt("start")
    try {
      await start(series, current, now)
      toast.show(`${SERIES[series].name} round #${current.nextRoundId} is open.`, "check")
    } catch (err) {
      toast.error("The round didn’t start. Someone may have started it already; the lobby has been refreshed.", err)
    }
  }

  return (
    <>
      <section className={s.hero}>
        <div>
          <h1 className={s.title}>
            <span className="sr-only">Lobby: </span>Pull up a <span className={s.seat}>seat.</span>
          </h1>
          <p className={s.sub}>
            Pick 3 Solana tokens. Score on how their prices move. Top score at your table takes the pot. See{" "}
            <Link to="/how">how it works</Link>
          </p>
        </div>
        {data && (
          <div className={s.seg} role="group" aria-label="Round series">
            {SERIES.map((x, i) => (
              <button key={x.key} aria-pressed={i === series} onClick={() => setParams({ series: x.key })}>
                <Icon name={x.icon} />
                {x.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {isPending && <LobbySkeleton />}

      {!data && error && (
        <div className="banner banner-error" role="alert">
          <Icon name="alert" />
          <div>
            {error instanceof NotInitialisedError ? (
              <>
                <b>Pickd isn’t set up on devnet yet.</b> There are no rounds to show.
              </>
            ) : (
              <>
                <b>Couldn’t load rounds.</b> The lobby couldn’t reach the devnet RPC. Check your connection, then try
                again.
              </>
            )}
          </div>
          <button className="btn btn-secondary" onClick={() => refetch()}>
            <Icon name="refresh" />
            Try again
          </button>
        </div>
      )}

      {data && current && (
        <>
          <section aria-labelledby="round-heading" className={s.roundSection}>
            <RoundCard
              series={series}
              data={current}
              phase={phase}
              now={now}
              canOpenRounds={data.canOpenRounds}
              startState={startState}
              onStart={onStart}
            />
          </section>

          {phase !== "none" && open && (
            <section aria-labelledby="leagues-heading">
              <div className="sec-h">
                <h2 id="leagues-heading">Leagues</h2>
              </div>
              <div className={s.leagues}>
                {LEAGUES.map((l, league) => (
                  <LeagueCard
                    key={l.key}
                    series={series}
                    league={league}
                    round={open}
                    phase={phase}
                    table={current.tables[league]}
                    myEntry={current.myOpenEntries[league]}
                    player={publicKey}
                    onConnect={() => setPrompt("join")}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <ConnectDialog
        open={prompt !== null}
        title={prompt === "start" ? "Connect a wallet to start a round" : "Connect a wallet to join"}
        description={
          prompt === "start"
            ? "Starting a round is a devnet transaction: your wallet pays a small SOL fee and the round account’s rent."
            : "You can browse rounds without a wallet. Joining a table pays the entry fee in tUSDC (test USDC)."
        }
        onClose={() => setPrompt(null)}
      />
    </>
  )
}

function usePhaseToasts(series: number, roundId: bigint | null, phase: Phase) {
  const toast = useToast()
  const prev = useRef({ series, roundId, phase })

  useEffect(() => {
    const before = prev.current
    prev.current = { series, roundId, phase }
    // skip the first load and series switches: only changes seen while watching
    if (before.series !== series || before.roundId === null || roundId === null) return

    const name = `${SERIES[series].name} round #${roundId}`
    if (before.roundId !== roundId && phase === "open") toast.show(`${name} is open for picks.`, "clock")
    else if (before.phase !== phase && phase === "soon") toast.show(`${name} locks soon. Edit your picks now.`, "clock")
    else if (before.phase !== phase && phase === "locking") toast.show(`Picks locked for ${name}.`, "lock")
  }, [series, roundId, phase, toast])
}

function LobbySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading rounds" className={s.skeleton}>
      <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="sk" style={{ width: 180, height: 32 }} />
        <div className="sk" style={{ width: "60%", height: 36 }} />
        <div className="sk" style={{ width: "80%", height: 28 }} />
      </div>
      <div className={s.leagues}>
        {LEAGUES.map((l) => (
          <div key={l.key} className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="sk" style={{ width: "50%", height: 28 }} />
            <div className="sk" style={{ height: 72 }} />
            <div className="sk" style={{ height: 44 }} />
            <div className="sk" style={{ height: 32 }} />
          </div>
        ))}
      </div>
    </div>
  )
}

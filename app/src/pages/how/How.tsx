import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Link, useLocation } from "react-router"
import { Icon } from "../../components/Icon"
import { BUDGET, LEAGUES, PICKS_PER_ENTRY, SEATS, SERIES } from "../../constants"
import { formatFee } from "../../format"
import { bpsTone, formatBps, pickScoreBps, rawChangeBps } from "../../scoring"
import { FAQ, FAQ_ALIASES } from "./faq"
import s from "./How.module.css"

const mark = (name: string, hue: number) => (
  <span className={s.mark} style={{ background: `oklch(0.52 0.11 ${hue})` }} aria-hidden="true">
    {name.slice(0, 2)}
  </span>
)

const at = (start: bigint, end: bigint) => ({ startPrice: start, lastPrice: end, endPrice: end })
const EXAMPLE = [
  { name: "Brindle", hue: 160, prices: at(100n, 112n), boosted: true },
  { name: "Kelvo", hue: 120, prices: at(100n, 97n), boosted: false },
  { name: "Lumora", hue: 300, prices: at(100n, 105n), boosted: false },
].map((p) => ({ ...p, change: rawChangeBps(p.prices, true) ?? 0n, counts: pickScoreBps(p.prices, p.boosted, true) }))
const EXAMPLE_SCORE = EXAMPLE.reduce((sum, p) => sum + p.counts, 0n)
const CAPPED = at(100_000n, 218_400n)
const CAPPED_CHANGE = rawChangeBps(CAPPED, true) ?? 0n
const CAPPED_COUNTS = pickScoreBps(CAPPED, false, true)

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches

export function How() {
  const { hash } = useLocation()
  const [current, setCurrent] = useState(FAQ[0].id)
  const groupRefs = useRef(new Map<string, HTMLElement>())

  useEffect(() => {
    const raw = decodeURIComponent(hash.slice(1))
    const id = FAQ_ALIASES[raw] ?? raw
    const item = document.getElementById(id)
    if (!(item instanceof HTMLDetailsElement)) return
    item.open = true
    item.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" })
    item.querySelector("summary")?.focus({ preventScroll: true })
    item.classList.remove(s.flash)
    void item.offsetWidth
    item.classList.add(s.flash)
  }, [hash])

  useEffect(() => {
    const inBand = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.id.replace(/^g-/, "")
          if (e.isIntersecting) inBand.add(id)
          else inBand.delete(id)
        }
        const first = FAQ.find((g) => inBand.has(g.id))
        if (first) setCurrent(first.id)
      },
      { rootMargin: "-90px 0px -60% 0px" },
    )
    groupRefs.current.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <section>
        <p className={s.eyebrow} aria-hidden="true">
          How it works
        </p>
        <h1 className={s.title}>
          <span className="sr-only">How it works &amp; FAQ: </span>How pickd <span className={s.lean}>works.</span>
        </h1>
      </section>

      <ol className={s.steps}>
        <Step n={1} title="Pick a round" text="Sprint, Hourly or Daily. Each round takes entries, then goes live.">
          {SERIES.map((x) => (
            <span key={x.key} className={s.chip}>
              <Icon name={x.icon} />
              {x.name}
            </span>
          ))}
        </Step>
        <Step
          n={2}
          title="Pick a league"
          text={
            <>
              Bronze, Silver or Gold. You’re seated automatically at a table of up to <span className="num">{SEATS}</span>.
            </>
          }
        >
          {LEAGUES.map((l) => (
            <span key={l.key} className={s.chip} style={{ "--tier": `var(${l.tierVar})` } as CSSProperties}>
              <span className={s.ring} />
              <span className="num">{formatFee(l.fee)}</span> tUSDC
            </span>
          ))}
        </Step>
        <Step
          n={3}
          title={`Pick ${PICKS_PER_ENTRY} tokens`}
          text={
            <>
              Spend up to <span className="num">{BUDGET}</span> credits. Tokens picked most last round cost the most.
            </>
          }
        >
          <div className={s.meter}>
            <div className={s.meterTop}>
              <span>Credits</span>
              <span className="num">45 / {BUDGET}</span>
            </div>
            <div className={s.meterBar}>
              <i style={{ width: "50%", background: "oklch(0.52 0.11 300)" }} />
              <i style={{ width: "30%", background: "oklch(0.52 0.11 120)" }} />
              <i style={{ width: "10%", background: "oklch(0.52 0.11 160)" }} />
            </div>
          </div>
        </Step>
        <Step
          n={4}
          title="Score on price moves"
          text="Top score at the table wins the pot. Winnings are sent to your wallet automatically."
        >
          {EXAMPLE.slice(0, 2).map((p) => (
            <span key={p.name} className={s.move}>
              {mark(p.name, p.hue)}
              {p.name} <span className={`num ${bpsTone(p.change)}`}>{formatBps(p.change)}</span>
            </span>
          ))}
        </Step>
      </ol>

      <section className={s.scoringSection} aria-labelledby="scoring-h">
        <p className={s.eyebrow}>Scoring</p>
        <h2 className={s.sectionTitle} id="scoring-h">
          Three picks, one number.
        </h2>
        <div className={s.scoring}>
          <ul className={s.rules}>
            <li>
              <span className={s.ruleIcon}>
                <Icon name="up" />
              </span>
              <span>Each pick scores its app token’s % price change from round start to round end.</span>
            </li>
            <li>
              <span className={s.ruleIcon}>
                <Icon name="lock" />
              </span>
              <span>
                Each pick is capped at <span className="num">±100%</span>.{" "}
                <span className={s.capExample}>
                  Orbitly <span className={`num ${bpsTone(CAPPED_CHANGE)}`}>{formatBps(CAPPED_CHANGE)}</span> → counts
                  as <span className="num">{formatBps(CAPPED_COUNTS)}</span>
                </span>
              </span>
            </li>
            <li>
              <span className={`${s.ruleIcon} ${s.boost}`}>
                <Icon name="zap" />
              </span>
              <span>
                Each round, one random app gets a <b>×2 boost</b>, revealed after the round starts. If it ends up, its
                capped change counts twice (max <span className="num">+200%</span>). If it ends down, it counts once.
              </span>
            </li>
            <li>
              <span className={s.ruleIcon}>
                <Icon name="check" />
              </span>
              <span>
                Your score is the sum of your <span className="num">{PICKS_PER_ENTRY}</span> picks. Credits don’t change
                it.
              </span>
            </li>
          </ul>
          <div className={`card ${s.example}`}>
            <p className={s.exampleLabel}>Worked example</p>
            <table>
              <caption className="sr-only">Worked scoring example</caption>
              <thead>
                <tr>
                  <th scope="col">Pick</th>
                  <th scope="col">Change</th>
                  <th scope="col">Counts as</th>
                </tr>
              </thead>
              <tbody>
                {EXAMPLE.map((p) => (
                  <tr key={p.name}>
                    <td>
                      <span className={s.app}>
                        {mark(p.name, p.hue)}
                        {p.name}
                        {p.boosted && (
                          <span className={s.boostTag}>
                            <Icon name="zap" />
                            ×2
                          </span>
                        )}
                      </span>
                    </td>
                    <td className={`num ${bpsTone(p.change)}`}>{formatBps(p.change)}</td>
                    <td className="num">{formatBps(p.counts)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Your score</td>
                  <td />
                  <td className="num">{formatBps(EXAMPLE_SCORE)}</td>
                </tr>
              </tfoot>
            </table>
            <p className={s.note}>
              {EXAMPLE[0].name} was the boost and ended up, so <span className="num">{formatBps(EXAMPLE[0].change)}</span>{" "}
              counts as <span className="num">{formatBps(EXAMPLE[0].counts)}</span>.
            </p>
          </div>
        </div>
      </section>

      <section className={s.faq} aria-labelledby="faq-h">
        <nav className={s.toc} aria-label="FAQ sections">
          <h2 className={s.sectionTitle} id="faq-h">
            FAQ
          </h2>
          {FAQ.map((g) => (
            <a key={g.id} href={`#g-${g.id}`} aria-current={current === g.id ? "true" : undefined}>
              {g.title}
            </a>
          ))}
        </nav>
        <div>
          {FAQ.map((g, gi) => (
            <section
              key={g.id}
              id={`g-${g.id}`}
              className={s.group}
              aria-labelledby={`gh-${g.id}`}
              ref={(el) => {
                if (el) groupRefs.current.set(g.id, el)
                else groupRefs.current.delete(g.id)
              }}
            >
              <h3 id={`gh-${g.id}`}>{g.title}</h3>
              <div className="card">
                {g.items.map((item, ii) => (
                  <details key={item.id} id={item.id} className={s.qa} open={gi === 0 && ii === 0}>
                    <summary>
                      <span>{item.q}</span>
                      <Icon name="chev" />
                    </summary>
                    <div className={s.answer}>{item.a}</div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section className={`card ${s.cta}`} aria-labelledby="cta-h">
        <div>
          <h2 id="cta-h">Ready?</h2>
          <p>Pick a round in the lobby.</p>
        </div>
        <Link className="btn btn-primary btn-lg" to="/">
          Pull up a seat
          <Icon name="chev" />
        </Link>
      </section>
    </>
  )
}

function Step({ n, title, text, children }: { n: number; title: string; text: ReactNode; children: ReactNode }) {
  return (
    <li className={`card ${s.step}`}>
      <span className={s.stepNumber} aria-hidden="true">
        {n}
      </span>
      <h3>
        <span className="sr-only">Step {n}: </span>
        {title}
      </h3>
      <p>{text}</p>
      <div className={s.visual} aria-hidden="true">
        {children}
      </div>
    </li>
  )
}

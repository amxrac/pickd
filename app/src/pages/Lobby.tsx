import s from './Lobby.module.css'

export function Lobby() {
  return (
    <section className={s.hero}>
      <div>
        <h1 className={s.title}>
          <span className="sr-only">Lobby: </span>Pull up a <span className={s.seat}>seat.</span>
        </h1>
        <p className={s.sub}>Five chairs a table. Top scores take the pot.</p>
      </div>
    </section>
  )
}

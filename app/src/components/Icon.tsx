// Ids of the <symbol>s in index.html (without the "i-" prefix).
export type IconName =
  | 'bell' | 'timer' | 'sun' | 'moon' | 'clock' | 'lock' | 'github' | 'msg' | 'info' | 'alert'
  | 'check' | 'refresh' | 'eye' | 'zap' | 'up' | 'down' | 'trophy' | 'ticket' | 'home' | 'chev'
  | 'wallet' | 'book' | 'play' | 'copy' | 'external' | 'logout'

export function Icon({ name, large = false }: { name: IconName; large?: boolean }) {
  return (
    <svg className={large ? 'i lg' : 'i'} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}

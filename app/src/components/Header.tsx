import { Link, NavLink } from 'react-router'
import { notificationsLabel, useNotifications } from '../notifications'
import { useTheme } from '../theme'
import { Icon } from './Icon'
import { UnreadCount } from './UnreadCount'
import { WalletButton } from './WalletButton'
import s from './Header.module.css'
import { SectionLink } from './SectionLink'

export function Header() {
  const { theme, toggle } = useTheme()
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const { unread } = useNotifications()

  return (
    <header className={s.header}>
      <div className={s.inner}>
        <Link className={s.wordmark} to="/" aria-label="Pickd, lobby">
          pickd<i aria-hidden="true">.</i>
        </Link>
        <nav className={s.nav} aria-label="Main">
          <SectionLink to="/" section="lobby" end>
            Lobby
          </SectionLink>
          <SectionLink to="/entries" section="entries">
            <span aria-hidden="true">Entries</span>
            <span className="sr-only">My entries</span>
          </SectionLink>
          <NavLink to="/leaderboard">Leaderboard</NavLink>
          <NavLink to="/how">How it works</NavLink>
        </nav>
        <div className={s.right}>
          <SectionLink
            className={`icon-btn ${s.hideSm}`}
            to="/notifications"
            section="notifications"
            aria-label={notificationsLabel(unread)}>
            <Icon name="bell" large />
            <UnreadCount unread={unread} />
          </SectionLink>
          <button className={`icon-btn ${s.hideSm}`} onClick={toggle} aria-label={`Switch to ${nextTheme} theme`}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} large />
          </button>
          <WalletButton />
        </div>
      </div>
    </header>
  )
}

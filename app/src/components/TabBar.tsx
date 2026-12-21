import { NavLink } from 'react-router'
import { notificationsLabel, useNotifications } from '../notifications'
import { Icon } from './Icon'
import { UnreadCount } from './UnreadCount'
import s from './TabBar.module.css'
import { SectionLink } from './SectionLink'

export function TabBar() {
  const { unread } = useNotifications()

  return (
    <nav className={s.tabbar} aria-label="Main, mobile">
      <SectionLink to="/" section="lobby" end>
        <Icon name="home" large />
        Lobby
      </SectionLink>
      <SectionLink to="/entries" section="entries">
        <Icon name="ticket" large />
        <span aria-hidden="true">Entries</span>
        <span className="sr-only">My entries</span>
      </SectionLink>
      <NavLink to="/leaderboard">
        <Icon name="trophy" large />
        <span aria-hidden="true">Leaders</span>
        <span className="sr-only">Leaderboard</span>
      </NavLink>
      <SectionLink to="/notifications" section="notifications" aria-label={notificationsLabel(unread)}>
        <Icon name="bell" large />
        <span aria-hidden="true">Alerts</span>
        <UnreadCount unread={unread} />
      </SectionLink>
    </nav>
  )
}

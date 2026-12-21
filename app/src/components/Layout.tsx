import { Outlet, ScrollRestoration } from 'react-router'
import { Footer } from './Footer'
import { Header } from './Header'
import { TabBar } from './TabBar'
import s from './Layout.module.css'
import { NotificationAlerts } from './NotificationAlerts'

export function Layout() {
  return (
    <div className={s.shell}>
      <a className={s.skip} href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className={s.main}>
        <Outlet />
      </main>
      <Footer />
      <TabBar />
      <NotificationAlerts />
      <ScrollRestoration />
    </div>
  )
}

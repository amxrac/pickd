import { Link } from 'react-router'
import { Icon } from '../components/Icon'

export function NotFound() {
  return (
    <div className="card empty">
      <div className="empty-icon">
        <Icon name="info" large />
      </div>
      <h1>Page not found</h1>
      <p>This page doesn’t exist, or isn’t built yet.</p>
      <Link className="btn btn-primary btn-lg" to="/">
        Back to the lobby
      </Link>
    </div>
  )
}

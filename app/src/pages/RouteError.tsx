import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { Icon } from '../components/Icon'

export function RouteError() {
  const error = useRouteError()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="banner banner-error" role="alert">
      <Icon name="alert" />
      <div>
        <b>Something went wrong on this page.</b> Reload to try again. If it keeps happening, report it from the footer.
      </div>
      <button className="btn btn-secondary" onClick={() => window.location.reload()}>
        <Icon name="refresh" />
        Reload
      </button>
    </div>
  )
}

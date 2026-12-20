import { createBrowserRouter } from 'react-router'
import { Layout } from './components/Layout'
import { Join } from './pages/join/Join'
import { Lobby } from './pages/lobby/Lobby'
import { NotFound } from './pages/NotFound'
import { RouteError } from './pages/RouteError'

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <Lobby /> },
          { path: 'join', element: <Join /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

import { createBrowserRouter } from 'react-router'
import { Layout } from './components/Layout'
import { Lobby } from './pages/Lobby'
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
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

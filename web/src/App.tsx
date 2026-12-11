import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router'
import { Loading } from './components/ui'
import { SessionProvider, useSession } from './lib/session'
import AddItem from './pages/AddItem'
import Calendar from './pages/Calendar'
import ItemDetail from './pages/ItemDetail'
import Login from './pages/Login'
import Look from './pages/Look'
import NewOutfit from './pages/NewOutfit'
import OAuthConsent from './pages/OAuthConsent'
import OutfitDetail from './pages/OutfitDetail'
import Outfits from './pages/Outfits'
import Profile from './pages/Profile'
import Setup from './pages/Setup'
import Wardrobe from './pages/Wardrobe'

// Signed in and part of a wardrobe, or sent where that gets fixed.
function RequireWardrobe() {
  const { loading, session, household } = useSession()
  const location = useLocation()
  if (loading) return <Loading />
  if (!session) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!household) return <Navigate to="/setup" replace />
  return <Outlet />
}

function RequireSession() {
  const { loading, session } = useSession()
  if (loading) return <Loading />
  if (!session) return <Navigate to="/login" replace />
  return <Outlet />
}

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  // ChatGPT's sign-in lands here; it handles its own redirect to /login.
  { path: '/oauth/consent', element: <OAuthConsent /> },
  { element: <RequireSession />, children: [{ path: '/setup', element: <Setup /> }] },
  {
    element: <RequireWardrobe />,
    children: [
      { path: '/', element: <Wardrobe /> },
      { path: '/add', element: <AddItem /> },
      { path: '/items/:id', element: <ItemDetail /> },
      { path: '/outfits', element: <Outfits /> },
      { path: '/outfits/new', element: <NewOutfit /> },
      { path: '/outfits/:id', element: <OutfitDetail /> },
      { path: '/look', element: <Look /> },
      { path: '/calendar', element: <Calendar /> },
      { path: '/profile', element: <Profile /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>
  )
}

import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import MainLayout from './components/MainLayout'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import VerifyEmail from './pages/VerifyEmail'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Explore from './pages/Explore'
import MapPage from './pages/MapPage'
import LegacyMapRedirect from './map/presentation/LegacyMapRedirect'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { canUseGoogleWebLogin } from './config/platform'
import Profile from './pages/Profile'
import ProtectedRoute from './components/ProtectedRoute'
import { useAuth } from './hooks/useAuth'
import { useI18n } from './i18n/useI18n'
import { OFFLINE_TOOLKIT_PATH } from './features/offline-toolkit/config'
import { TRIP_PLANNER_PATH } from './features/trip-planner/config'
import { VISUAL_TRANSLATOR_PATH } from './features/visual-translator/config'
import { TRAVEL_PASSPORT_PATH } from './features/travel-passport/config'

// Admin Pages
import AdminLayout from './pages/Admin/AdminLayout'
import Dashboard from './pages/Admin/Dashboard'
import UserManagement from './pages/Admin/UserManagement'
import LocationManagement from './pages/Admin/LocationManagement'
import ContributionModeration from './pages/Admin/ContributionModeration'

import './App.css'

const OfflineToolkit = lazy(() => import('./pages/OfflineToolkit'))
const TripPlanner = lazy(() => import('./pages/TripPlanner'))
const VisualTranslator = lazy(() => import('./pages/VisualTranslator'))
const TravelPassport = lazy(() => import('./pages/TravelPassport'))
const TripSync = lazy(() => import('./features/trip-planner/TripSync'))
const PassportSync = lazy(() => import('./features/travel-passport/PassportSync'))

const travelRoutes = [
  [OFFLINE_TOOLKIT_PATH, 'Đang mở sổ tay…', OfflineToolkit],
  [TRIP_PLANNER_PATH, 'Đang mở lịch trình…', TripPlanner],
  [VISUAL_TRANSLATOR_PATH, 'Đang mở quét dịch…', VisualTranslator],
  [TRAVEL_PASSPORT_PATH, 'Đang mở hộ chiếu…', TravelPassport],
]

function App() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const location = useLocation();

  // Helper to get redirect path based on role
  const getHomeRedirect = () => {
    if (user?.role === 'Admin' || user?.role == 0) return "/admin/dashboard";
    const from = location.state?.from;
    return from ? `${from.pathname}${from.search || ''}${from.hash || ''}` : '/';
  };

  return <>
    <Routes>
      {/* Các trang có Header và Footer */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        {travelRoutes.map(([path, loading, Page]) => (
          <Route key={path} path={path} element={
            <Suspense fallback={<p className="p-6 text-slate-300" role="status">{t(loading)}</p>}>
              <Page />
            </Suspense>
          } />
        ))}
        
        {/* Auth routes - redirect to home if already logged in */}
        <Route path="/login" element={user ? <Navigate to={getHomeRedirect()} replace /> : canUseGoogleWebLogin ? (
          <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID} locale={language}><Login /></GoogleOAuthProvider>
        ) : <Login />} />
        <Route path="/register" element={user ? <Navigate to={getHomeRedirect()} replace /> : <Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={user ? <Navigate to={getHomeRedirect()} replace /> : <ForgotPassword />} />

        {/* Protected routes within MainLayout */}
        <Route element={<ProtectedRoute />}>
          <Route path="/explore" element={<Explore />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      {/* One public map workspace; account/admin writes retain API authorization. */}
      <Route path="/map" element={<MapPage />} />
      <Route path="/offline" element={<LegacyMapRedirect />} />
      <Route path="/map/online" element={<LegacyMapRedirect />} />

      {/* Admin Routes */}
      <Route element={<ProtectedRoute requiredRole="Admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<Dashboard />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/admin/locations" element={<LocationManagement />} />
          <Route path="/admin/contributions" element={<ContributionModeration />} />
        </Route>
      </Route>

      {/* Reset Password - Outside all logic to ensure it loads */}
      <Route path="/reset-password" element={<ResetPassword />} />
      
      {/* Catch all - 404 or redirect */}
      <Route path="*" element={<Navigate to={getHomeRedirect()} replace />} />
    </Routes>
    {user?.id && (
      <Suspense fallback={null}>
        <TripSync ownerId={user.id} />
        <PassportSync ownerId={user.id} />
      </Suspense>
    )}
  </>
}

export default App

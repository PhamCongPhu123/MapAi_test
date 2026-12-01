import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import MainLayout from './components/MainLayout'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import VerifyEmail from './pages/VerifyEmail'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Explore from './pages/Explore'
import MapPage from './pages/MapPage'
import Profile from './pages/Profile'
import ProtectedRoute from './components/ProtectedRoute'
import { OFFLINE_TOOLKIT_PATH } from './features/offline-toolkit/config'
import { TRIP_PLANNER_PATH } from './features/trip-planner/config'
import { VISUAL_TRANSLATOR_PATH } from './features/visual-translator/config'
import { TRAVEL_PASSPORT_PATH } from './features/travel-passport/config'
import { useAuth } from './hooks/useAuth'
import { useLocalAccountId } from './hooks/useLocalAccountId'
import { useI18n } from './i18n/useI18n'

// Admin Pages
import AdminLayout from './pages/Admin/AdminLayout'
import Dashboard from './pages/Admin/Dashboard'
import UserManagement from './pages/Admin/UserManagement'
import LocationManagement from './pages/Admin/LocationManagement'

import './App.css'

const OfflineToolkit = lazy(() => import('./pages/OfflineToolkit'))
const TripPlanner = lazy(() => import('./pages/TripPlanner'))
const TripSync = lazy(() => import('./features/trip-planner/TripSync'))
const VisualTranslator = lazy(() => import('./pages/VisualTranslator'))
const TravelPassport = lazy(() => import('./pages/TravelPassport'))
const PassportSync = lazy(() => import('./features/travel-passport/PassportSync'))

function App() {
  const { t, language } = useI18n()
  const { user } = useAuth();
  const passportOwner = useLocalAccountId();

  // Helper to get redirect path based on role
  const getHomeRedirect = () => {
    if (user?.role === 'Admin' || user?.role == 0) return "/admin/dashboard";
    return "/";
  };

  return <>
    <Routes>
      <Route path={TRAVEL_PASSPORT_PATH} element={
        <Suspense fallback={<p className="p-6" role="status">{t('Đang mở hộ chiếu…')}</p>}>
          <TravelPassport />
        </Suspense>
      } />

      <Route path={VISUAL_TRANSLATOR_PATH} element={
        <Suspense fallback={<p className="p-6" role="status">{t('Đang mở quét dịch…')}</p>}>
          <VisualTranslator />
        </Suspense>
      } />

      <Route path={TRIP_PLANNER_PATH} element={
        <Suspense fallback={<p className="p-6" role="status">{t('Đang mở lịch trình…')}</p>}>
          <TripPlanner />
        </Suspense>
      } />

      <Route path={OFFLINE_TOOLKIT_PATH} element={
        <Suspense fallback={<p className="p-6" role="status">{t('Đang mở sổ tay…')}</p>}>
          <OfflineToolkit />
        </Suspense>
      } />

      {/* Các trang có Header và Footer */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        
        {/* Auth routes - redirect to home if already logged in */}
        <Route path="/login" element={user ? <Navigate to={getHomeRedirect()} replace /> : (
          <GoogleOAuthProvider locale={language} clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
            <Login />
          </GoogleOAuthProvider>
        )} />
        <Route path="/register" element={user ? <Navigate to={getHomeRedirect()} replace /> : <Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={user ? <Navigate to={getHomeRedirect()} replace /> : <ForgotPassword />} />

        {/* Protected routes within MainLayout */}
        <Route element={<ProtectedRoute />}>
          <Route path="/explore" element={<Explore />} />
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Protected routes OUTSIDE MainLayout (e.g. Map) */}
      <Route element={<ProtectedRoute />}>
        <Route path="/map" element={<MapPage />} />
      </Route>

      {/* Admin Routes */}
      <Route element={<ProtectedRoute requiredRole="Admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<Dashboard />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/admin/locations" element={<LocationManagement />} />
        </Route>
      </Route>

      {/* Reset Password - Outside all logic to ensure it loads */}
      <Route path="/reset-password" element={<ResetPassword />} />
      
      {/* Catch all - 404 or redirect */}
      <Route path="*" element={<Navigate to={getHomeRedirect()} replace />} />
    </Routes>
    {user?.id && (
      <Suspense fallback={null}><TripSync ownerId={user.id} /></Suspense>
    )}
    {passportOwner && (
      <Suspense fallback={null}><PassportSync ownerId={passportOwner} /></Suspense>
    )}
  </>
}

export default App

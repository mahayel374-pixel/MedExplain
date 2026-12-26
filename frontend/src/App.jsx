import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import DisclaimerBanner from './components/DisclaimerBanner.jsx'
import Navbar from './components/Navbar.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import AssistantPage from './pages/AssistantPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import DoctorPrepPage from './pages/DoctorPrepPage.jsx'
import FamilyProfilesPage from './pages/FamilyProfilesPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import ReportDetailPage from './pages/ReportDetailPage.jsx'
import ReportsLibraryPage from './pages/ReportsLibraryPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import TrendsPage from './pages/TrendsPage.jsx'

export function ProtectedRoute({ children }) {
  const { token, user } = useAuth()
  const location = useLocation()

  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname }}
        replace
      />
    )
  }

  return children
}

function PublicLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#F8F6F2] text-[#14263D] flex flex-col">
      <DisclaimerBanner />
      <Navbar />
      {children}
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/"
            element={
              <PublicLayout>
                <LandingPage />
              </PublicLayout>
            }
          />
          <Route
            path="/login"
            element={
              <PublicLayout>
                <AuthPage mode="login" />
              </PublicLayout>
            }
          />
          <Route
            path="/register"
            element={
              <PublicLayout>
                <AuthPage mode="register" />
              </PublicLayout>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <AppShell>
                  <DashboardPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute>
                <AppShell>
                  <ReportsLibraryPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports/:id"
            element={
              <ProtectedRoute>
                <AppShell>
                  <ReportDetailPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/trends"
            element={
              <ProtectedRoute>
                <AppShell>
                  <TrendsPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/assistant"
            element={
              <ProtectedRoute>
                <AppShell>
                  <AssistantPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor-prep"
            element={
              <ProtectedRoute>
                <AppShell>
                  <DoctorPrepPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/family"
            element={
              <ProtectedRoute>
                <AppShell>
                  <FamilyProfilesPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <AppShell>
                  <SettingsPage />
                </AppShell>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App

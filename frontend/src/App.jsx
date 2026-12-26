import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import DisclaimerBanner from './components/DisclaimerBanner.jsx'
import Navbar from './components/Navbar.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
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
              <AppShell>
                <DashboardPage />
              </AppShell>
            }
          />
          <Route
            path="/reports"
            element={
              <AppShell>
                <ReportsLibraryPage />
              </AppShell>
            }
          />
          <Route
            path="/reports/:id"
            element={
              <AppShell>
                <ReportDetailPage />
              </AppShell>
            }
          />
          <Route
            path="/trends"
            element={
              <AppShell>
                <TrendsPage />
              </AppShell>
            }
          />
          <Route
            path="/assistant"
            element={
              <AppShell>
                <AssistantPage />
              </AppShell>
            }
          />
          <Route
            path="/doctor-prep"
            element={
              <AppShell>
                <DoctorPrepPage />
              </AppShell>
            }
          />
          <Route
            path="/family"
            element={
              <AppShell>
                <FamilyProfilesPage />
              </AppShell>
            }
          />
          <Route
            path="/settings"
            element={
              <AppShell>
                <SettingsPage />
              </AppShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App

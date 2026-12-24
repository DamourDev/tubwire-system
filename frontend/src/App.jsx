/**
 * App.jsx — TUBWIRE routing shell
 *
 * React Router v6 BrowserRouter setup with:
 *  - Public routes (/, /login, /register)
 *  - Protected citizen routes (/dashboard, /report, /map)
 *  - Shared auth routes (/notifications, /profile, /issue/:id)
 *  - Protected leader routes (/leader, /leader/team)
 *  - Protected admin routes (/admin)
 *  - 404 catch-all → redirect to /
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import ProtectedRoute from './components/common/ProtectedRoute';

// Unauthenticated pages
import LandingPage   from './pages/Unauthenticated/LandingPage';
import LoginPage     from './pages/Unauthenticated/LoginPage';
import RegisterPage  from './pages/Unauthenticated/RegisterPage';

// Citizen pages
import CitizenDashboard from './pages/Citizen/CitizenDashboard';
import ReportWizard     from './pages/Citizen/ReportWizard';
import MapPage from './pages/Citizen/MapPage';

// Shared auth pages
import NotificationsPage from './pages/Shared/NotificationsPage';
import ProfilePage from './pages/Shared/ProfilePage';
import IssueDetailPage from './pages/Citizen/IssueDetailPage';

// Leader pages
import LeaderDashboard from './pages/Leader/LeaderDashboard';
import TeamManagementPage from './pages/Leader/TeamManagementPage';

// Admin pages
import AdminDashboard from './pages/Admin/AdminDashboard';

const ALL_ROLES = ['citizen', 'leader', 'admin'];

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
      <AuthProvider>
        <LanguageProvider>
        <SocketProvider>
          <Routes>
            {/* ── Public routes ──────────────────────── */}
            <Route path="/"         element={<LandingPage />} />
            <Route path="/login"    element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* ── Citizen protected routes ───────────── */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute requiredRole="citizen">
                  <CitizenDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/report"
              element={
                <ProtectedRoute requiredRole="citizen">
                  <ReportWizard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/map"
              element={
                <ProtectedRoute requiredRole={ALL_ROLES}>
                  <MapPage />
                </ProtectedRoute>
              }
            />

            {/* ── Shared authenticated routes ─────────── */}
            <Route
              path="/notifications"
              element={
                <ProtectedRoute requiredRole={ALL_ROLES}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute requiredRole={ALL_ROLES}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/issue/:id"
              element={
                <ProtectedRoute requiredRole={ALL_ROLES}>
                  <IssueDetailPage />
                </ProtectedRoute>
              }
            />

            {/* ── Leader protected routes ────────────── */}
            <Route
              path="/leader"
              element={
                <ProtectedRoute requiredRole="leader">
                  <LeaderDashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/leader/team"
              element={
                <ProtectedRoute requiredRole="leader">
                  <TeamManagementPage />
                </ProtectedRoute>
              }
            />

            {/* ── Admin protected routes ─────────────── */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* ── Catch-all → home ───────────────────── */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SocketProvider>
        </LanguageProvider>
      </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

/**
 * ProtectedRoute — route guard component
 *
 * Redirects unauthenticated users to /login.
 * If `requiredRole` is provided (string or array), validates the user's role
 * and redirects role-mismatched users to their correct dashboard.
 */

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ROLE_DASHBOARDS = {
  citizen: '/dashboard',
  leader:  '/leader',
  admin:   '/admin',
};

function getRoleCategory(role) {
  if (!role) return null;
  if (role === 'Admin') return 'admin';
  if (role.includes('Leader')) return 'leader';
  if (role === 'Citizen') return 'citizen';
  return 'citizen';
}

/**
 * @param {React.ReactNode} children
 * @param {string|string[]} [requiredRole] — single role or array of allowed roles
 */
export default function ProtectedRoute({ children, requiredRole }) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  // While restoring session from localStorage, show a minimal full-screen loader
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-on-surface-variant font-sans text-body-md">Loading…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userCategory = getRoleCategory(user?.role);

  if (requiredRole) {
    const allowedRoles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    if (!allowedRoles.includes(userCategory)) {
      const correctDash = ROLE_DASHBOARDS[userCategory] ?? '/login';
      return <Navigate to={correctDash} replace />;
    }
  }

  return children;
}

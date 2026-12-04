import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './state/AuthContext';
import { RunnerProvider } from './state/RunnerContext';
import AuthPage from './pages/Auth';
import App from './App';

function Workspace() {
  const { session } = useAuth();
  const location = useLocation();
  if (!session) return <Navigate to={`/login?from=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return <RunnerProvider><App /></RunnerProvider>;
}

export default function AuthApp() {
  return <Routes>
    <Route path="/login" element={<AuthPage key="login" />} />
    <Route path="/register" element={<AuthPage key="register" registration />} />
    <Route path="*" element={<Workspace />} />
  </Routes>;
}

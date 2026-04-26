import { Link, Outlet, useNavigate } from 'react-router-dom';
import { clearToken, getCurrentUser } from '../lib/api';

export default function Layout() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  function handleSignOut() {
    clearToken();
    localStorage.removeItem('user');
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="text-lg font-semibold">QR Attribution</Link>
            <nav className="flex gap-6 text-sm">
              <Link to="/" className="text-gray-700 hover:text-ink">Overview</Link>
              <Link to="/campaigns" className="text-gray-700 hover:text-ink">Campaigns</Link>
              <Link to="/redemptions" className="text-gray-700 hover:text-ink">Redemptions</Link>
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-600">{user?.name}</span>
            <button onClick={handleSignOut} className="text-gray-700 hover:text-accent">Sign out</button>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}

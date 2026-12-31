import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAppHeight } from '../../hooks/useAppHeight';
import BottomNav from './BottomNav';
import Header from './Header';
import Sidebar from './Sidebar';

export default function AppLayout() {
  useAppHeight();
  const { mustChoose } = useAuth();
  const location = useLocation();

  // The log in page comes first, then the learner lands on the page they opened.
  if (mustChoose) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  // Pinned to the visible screen (not sized with vh units) so the bottom
  // navigation can never end up below the fold on phones.
  return (
    <div className="app-shell fixed inset-0 flex flex-col overflow-hidden bg-paper text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header />
      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 overflow-hidden">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto px-3 pb-6 pt-4 sm:px-6 sm:pt-5 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

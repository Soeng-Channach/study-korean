import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useAppHeight } from '../../hooks/useAppHeight';
import RouteFallback from '../ui/RouteFallback';
import BrandMark from './BrandMark';
import HangulBackdrop from './HangulBackdrop';

// Log in, sign up and password reset stand alone, without the app's navigation.
export default function AuthLayout() {
  useAppHeight();

  return (
    <div className="app-shell fixed inset-0 overflow-hidden bg-paper text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HangulBackdrop />
      <main className="relative h-full overflow-y-auto">
        <div className="flex min-h-full flex-col justify-center px-4 py-8">
          <div className="mx-auto mb-6 flex w-full max-w-md items-center gap-2.5">
            <BrandMark />
            <span className="text-[15px] font-extrabold tracking-tight text-slate-950 dark:text-white">TOPIK Study</span>
          </div>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

import { Outlet } from 'react-router-dom';
import { MobileBottomNav } from './MobileBottomNav';
import { Navbar } from './Navbar';

export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6 md:pt-9 md:pb-14">
        <Outlet />
      </main>
      <MobileBottomNav />
    </div>
  );
}

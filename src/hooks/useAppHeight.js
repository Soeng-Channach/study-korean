import { useEffect } from 'react';

// Keeps --app-height equal to the height that is really visible. On Android
// (installed app and in-app browsers) 100vh / 100dvh is sometimes reported
// taller than the screen, which pushed the bottom navigation out of view.
export function useAppHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--app-height', `${window.innerHeight}px`);

    measure();
    // The first value can be wrong while the system bars are still settling.
    const timers = [100, 500, 1500].map((delay) => window.setTimeout(measure, delay));
    const onVisible = () => {
      if (document.visibilityState === 'visible') measure();
    };

    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.addEventListener('pageshow', measure);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.removeEventListener('pageshow', measure);
      document.removeEventListener('visibilitychange', onVisible);
      root.style.removeProperty('--app-height');
    };
  }, []);
}

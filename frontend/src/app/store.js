import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import auth from '../features/authSlice';
import theme from '../features/themeSlice';
import recent from '../features/recentSlice';
import { api } from '../api/rtk';

// Tiny persistence: only the cached user, theme and recently viewed jobs are kept in localStorage.
// The session itself lives in HTTP-only cookies; RTK Query's cache is memory-only.
const KEY = 'hirely_state';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const saved = load();

export const store = configureStore({
  reducer: { auth, theme, recent, [api.reducerPath]: api.reducer },
  preloadedState: {
    auth: { user: saved.auth?.user ?? null },
    theme: { mode: saved.theme?.mode ?? 'system' },
    recent: { jobs: saved.recent?.jobs ?? [] },
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

setupListeners(store.dispatch); // refetchOnFocus / refetchOnReconnect

let timer;
store.subscribe(() => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const { auth: a, theme: t, recent: r } = store.getState();
    try { localStorage.setItem(KEY, JSON.stringify({ auth: { user: a.user }, theme: t, recent: r })); } catch { /* storage blocked or full */ }
  }, 200);
});

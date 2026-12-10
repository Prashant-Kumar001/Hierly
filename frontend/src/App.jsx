import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router';
import { useSelector } from 'react-redux';
import { useMeQuery } from './api/rtk';
import { useSocket } from './hooks/useSocket';
import { router } from './router';
import { Spinner } from './components/ui';

function useTheme() {
  const mode = useSelector((s) => s.theme.mode);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && mq.matches));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);
}

export default function App() {
  const user = useSelector((s) => s.auth.user);
  const { isSuccess, isError } = useMeQuery(); // validates the cookie session on load
  const [booted, setBooted] = useState(false);
  useEffect(() => { if (isSuccess || isError) setBooted(true); }, [isSuccess, isError]);
  useTheme();
  useSocket(user?._id);

  if (!booted) return <div className="flex h-screen items-center justify-center"><Spinner className="h-6 w-6 text-brand" /></div>;
  return <RouterProvider router={router} />;
}

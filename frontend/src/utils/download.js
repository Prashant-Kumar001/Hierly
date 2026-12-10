import { API_URL } from '../config';

// Authenticated file download (cookies + one refresh retry), saved through a temporary link
export const downloadFile = async (path, fallbackName, params = {}) => {
  const url = new URL(`${API_URL}${path}`);
  Object.entries(params).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
  const get = () => fetch(url, { credentials: 'include' });

  let res = await get();
  if (res.status === 401) { await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' }); res = await get(); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Download failed');

  const name = /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') || '')?.[1] || fallbackName;
  const href = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};

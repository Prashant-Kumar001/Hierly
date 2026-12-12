import { API_URL } from "../config";

// Resumes are stored as "/files/resumes/<id>" and served by the API behind your login cookie.
// Older records may hold a full https URL, which is used as-is.
export const isInternalFile = (url) =>
  typeof url === "string" && url.startsWith("/");
export const fileUrl = (url, params) => {
  const u = new URL(isInternalFile(url) ? `${API_URL}${url}` : url);
  if (params)
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
  return u.toString();
};

// Fetches a file as a Blob with the session cookie, retrying once after a token refresh
export const fetchFileBlob = async (url) => {
  const target = fileUrl(url);
  const opts = isInternalFile(url) ? { credentials: "include" } : {};
  let res = await fetch(target, opts);
  if (res.status === 401 && isInternalFile(url)) {
    await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    res = await fetch(target, opts);
  }
  if (!res.ok)
    throw new Error(
      res.status === 404
        ? "This file is no longer available."
        : res.status === 401
          ? "Please log in again to view this file."
          : "Could not load the file.",
    );
  return res.blob();
};

export const formatBytes = (n = 0) =>
  n < 1024
    ? `${n} B`
    : n < 1048576
      ? `${(n / 1024).toFixed(0)} KB`
      : `${(n / 1048576).toFixed(1)} MB`;

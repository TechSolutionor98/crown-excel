import { headers } from "next/headers";

export async function adminFetch(url, options = {}) {
  const incomingHeaders = await headers();
  const requestHeaders = new Headers(options.headers || {});
  const cookie = incomingHeaders.get("cookie");
  if (cookie) requestHeaders.set("cookie", cookie);
  return fetch(url, { ...options, headers: requestHeaders });
}

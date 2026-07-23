import { useEffect, useRef } from 'react';

/**
 * Calls `callback` every `intervalMs` milliseconds while `enabled` is true.
 *
 * Why this exists: Socket.IO needs a persistent connection to a
 * long-running server process. That works fine self-hosted, but on
 * Vercel the backend runs as serverless functions with no persistent
 * process to hold a WebSocket open — so Socket.IO updates silently
 * never arrive there. Polling works identically in both environments,
 * so every page that needs "live" data uses this as the reliable
 * baseline, with Socket.IO layered on top as a nice-to-have for
 * self-hosted deployments (near-instant instead of poll-interval delay).
 */
export function usePolling(callback, intervalMs = 4000, enabled = true) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const interval = setInterval(() => savedCallback.current(), intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs, enabled]);
}

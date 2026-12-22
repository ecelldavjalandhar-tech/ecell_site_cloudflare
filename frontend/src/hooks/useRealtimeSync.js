// Lightweight real-time sync across tabs & views (polling + focus/visibility/online + BroadcastChannel).

import { useEffect, useRef, useState } from 'react';

const CHANNEL_NAME = 'ecell-data-sync';
const WINDOW_EVENT = 'ecell:data-updated';

let sharedChannel = null;
function getChannel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

/** Notify all open tabs and mounted views that backend data changed. */
export function notifyDataChanged(scope = 'all') {
  const payload = { scope, at: Date.now() };
  try {
    getChannel()?.postMessage(payload);
  } catch {
    // Non-fatal
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WINDOW_EVENT, { detail: payload }));
  }
}

/**
 * Re-run `callback` silently on an interval (when tab is visible), on tab focus/visibility/online,
 * and whenever `notifyDataChanged()` fires for matching scopes.
 */
export function useRealtimeSync(callback, { intervalMs = 10000, scopes = null, enabled = true } = {}) {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  const scopesKey = Array.isArray(scopes) ? scopes.slice().sort().join(',') : '*';

  useEffect(() => {
    if (!enabled) return undefined;

    const allowedScopes = scopesKey === '*' ? null : new Set(scopesKey.split(','));
    const shouldHandle = (scope) => {
      if (!allowedScopes || !scope || scope === 'all') return true;
      return allowedScopes.has(scope);
    };

    const trigger = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      Promise.resolve(cbRef.current()).catch(() => {});
    };

    const timer = intervalMs > 0 ? window.setInterval(trigger, intervalMs) : null;

    const onVisibility = () => {
      if (document.visibilityState === 'visible') trigger();
    };
    const onFocus = () => trigger();
    const onOnline = () => trigger();
    const onWindowUpdate = (event) => {
      if (shouldHandle(event?.detail?.scope)) trigger();
    };

    const channel = getChannel();
    const onChannelMessage = (event) => {
      if (shouldHandle(event?.data?.scope)) trigger();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener(WINDOW_EVENT, onWindowUpdate);
    channel?.addEventListener?.('message', onChannelMessage);

    return () => {
      if (timer !== null) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener(WINDOW_EVENT, onWindowUpdate);
      channel?.removeEventListener?.('message', onChannelMessage);
    };
  }, [intervalMs, scopesKey, enabled]);
}

/** Reactive timestamp tick so deadline/event-end tags flip automatically without refreshing. */
export function useNowTick(intervalMs = 15000) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return nowMs;
}

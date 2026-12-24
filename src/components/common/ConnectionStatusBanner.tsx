"use client";

import { useEffect, useRef, useState } from "react";

export type ConnectionState = "connected" | "reconnecting" | "offline" | "restored";

const MESSAGES: Record<ConnectionState, string> = {
  connected: "All systems operational",
  reconnecting: "Connection lost. Reconnecting...",
  offline: "Unable to connect. Check your internet.",
  restored: "Connection restored successfully.",
};

const STYLES: Record<ConnectionState, string> = {
  connected: "bg-emerald-600",
  reconnecting: "bg-amber-500",
  offline: "bg-red-600",
  restored: "bg-emerald-600",
};

// Healthy: check rarely, so idle tabs add little load. While disconnected: check often, to notice recovery quickly.
const CHECK_INTERVAL_MS = 30_000;
const RETRY_INTERVAL_MS = 4000;
const PROBE_TIMEOUT_MS = 3500;
const RESTORED_VISIBLE_MS = 3000;
const API_URL = process.env.NEXT_PUBLIC_API_URL;

/**
 * Resolves true if the URL answers with ANY HTTP response (even 401/404);
 * false only on a network failure or timeout. `no-cors` keeps CORS from
 * turning a healthy server into a false alarm.
 */
async function reachable(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(url, { method: "GET", mode: "no-cors", cache: "no-store", signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function checkConnection(): Promise<"ok" | "offline" | "unreachable"> {
  if (!navigator.onLine) return "offline";
  const bust = `_=${Date.now()}`;
  const checks = [reachable(`/favicon.ico?${bust}`)];
  // The backend is what the app really needs; check it too when configured.
  if (API_URL) checks.push(reachable(API_URL));
  const results = await Promise.all(checks);
  return results.every(Boolean) ? "ok" : "unreachable";
}

/**
 * Global connection banner. "Connected" is announced to screen readers but the
 * visual banner stays hidden; offline / reconnecting / restored are shown.
 */
export default function ConnectionStatusBanner() {
  const [state, setState] = useState<ConnectionState>("connected");
  const stateRef = useRef<ConnectionState>("connected");

  useEffect(() => {
    let cancelled = false;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let loopTimer: ReturnType<typeof setTimeout> | undefined;

    const set = (next: ConnectionState) => {
      if (cancelled || stateRef.current === next) return;
      stateRef.current = next;
      setState(next);
    };

    const run = async () => {
      if (loopTimer) clearTimeout(loopTimer);
      const result = await checkConnection();
      if (cancelled) return;
      const current = stateRef.current;
      clearTimeout(loopTimer);

      if (result === "ok") {
        if (current === "offline" || current === "reconnecting") {
          set("restored");
          hideTimer = setTimeout(() => set("connected"), RESTORED_VISIBLE_MS);
        }
      } else {
        if (hideTimer) clearTimeout(hideTimer);
        set(result === "offline" ? "offline" : "reconnecting");
      }
      // hidden tabs stop checking; showing the tab again checks at once
      if (!document.hidden) loopTimer = setTimeout(run, result === "ok" ? CHECK_INTERVAL_MS : RETRY_INTERVAL_MS);
    };

    const onOffline = () => {
      if (hideTimer) clearTimeout(hideTimer);
      set("offline");
    };
    const onOnline = () => {
      if (stateRef.current === "offline") set("reconnecting");
      void run();
    };

    const onVisibility = () => {
      if (document.hidden) clearTimeout(loopTimer);
      else void run();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    void run();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      if (hideTimer) clearTimeout(hideTimer);
      if (loopTimer) clearTimeout(loopTimer);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        state === "connected"
          ? "sr-only"
          : `fixed inset-x-0 top-0 z-[10000] px-4 py-2 text-center text-sm font-medium text-white shadow ${STYLES[state]}`
      }
    >
      {state === "reconnecting" && (
        <span
          aria-hidden="true"
          className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent align-[-2px]"
        />
      )}
      {MESSAGES[state]}
    </div>
  );
}

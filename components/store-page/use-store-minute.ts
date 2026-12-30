import { useSyncExternalStore } from "react";

function everyMinute(onChange: () => void) {
  const timer = setInterval(onChange, 15_000);
  return () => clearInterval(timer);
}

/** The current minute in the browser, or null in the prerendered HTML, which can be days old. */
export function useCurrentMinute(): Date | null {
  const minute = useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / 60_000), () => null);
  return minute === null ? null : new Date(minute * 60_000);
}

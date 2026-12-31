import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

/** One timer for the whole page, however many stores it lists. */
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  timer ??= setInterval(() => listeners.forEach(listener => listener()), 15_000);
  return () => {
    listeners.delete(onChange);
    if (!listeners.size) { clearInterval(timer); timer = undefined; }
  };
}

/** The current minute in the browser, or null in the prerendered HTML, which can be days old. */
export function useCurrentMinute(): Date | null {
  const minute = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000), () => null);
  return minute === null ? null : new Date(minute * 60_000);
}

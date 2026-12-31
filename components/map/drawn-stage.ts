import type { Point } from "@/lib/dot-map";
import { fromWorld, shifted, toWorld, ZOOM, type Camera, type Stage } from "./view";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOut = (t: number) => 1 - (1 - t) ** 4;
const between = (zoom: number) => Math.min(ZOOM.most, Math.max(ZOOM.least, zoom));

/**
 * Moves the map we draw ourselves: drag, pinch, wheel, arrow keys and buttons. The ground
 * is the finger while it is down, and a touch stops any movement under way.
 */
export function drawnStage(root: HTMLElement, start: Camera, on: { move(): void; settle(byHand: boolean): void }): Stage & { stop(): void } {
  let camera = start, frame = 0, dragged = false, wheel: ReturnType<typeof setTimeout> | undefined;
  const fingers = new Map<number, Point>();
  const controller = new AbortController(), { signal } = controller;

  const show = (next: Camera) => { camera = next; on.move(); };
  function go(target: Camera, smooth: boolean, byHand = false) {
    cancelAnimationFrame(frame);
    const zoom = between(target.zoom), from = camera;
    const end = () => { show({ center: target.center, zoom }); on.settle(byHand); };
    if (!smooth || reducedMotion()) return end();
    const a = toWorld(from.center, zoom), b = toWorld(target.center, zoom);
    // A long way off, gliding would only show empty ground.
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 2 * Math.max(root.clientWidth, root.clientHeight)) return end();
    const began = performance.now(), duration = zoom === from.zoom ? 300 : 200;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - began) / duration), k = easeOut(t);
      if (t === 1) return end();
      show({ center: fromWorld([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], zoom), zoom: from.zoom + (zoom - from.zoom) * k });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  /** Zooms around a point on screen, which stays where it is. */
  function zoomAt([x, y]: Point, zoom: number) {
    const next = between(zoom), dx = root.clientWidth / 2 - x, dy = root.clientHeight / 2 - y;
    show(shifted({ center: shifted(camera, dx, dy).center, zoom: next }, -dx, -dy));
  }
  const local = (event: MouseEvent): Point => { const box = root.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  const spanOf = ([a, b]: Point[]) => ({ middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point, apart: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])) });

  root.addEventListener("pointerdown", event => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest("[data-map-still]"))) return;
    cancelAnimationFrame(frame);
    if (!fingers.size) dragged = false;
    fingers.set(event.pointerId, local(event));
  }, { signal });
  root.addEventListener("pointermove", event => {
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const now = local(event);
    // A few pixels are a tap with a shaky hand.
    if (!dragged && fingers.size === 1 && Math.hypot(now[0] - last[0], now[1] - last[1]) < 5) return;
    dragged = true;
    if (!root.hasPointerCapture(event.pointerId)) root.setPointerCapture(event.pointerId);
    const before = [...fingers.values()].slice(0, 2);
    fingers.set(event.pointerId, now);
    const after = [...fingers.values()].slice(0, 2);
    if (after.length < 2) return show(shifted(camera, now[0] - last[0], now[1] - last[1]));
    const was = spanOf(before), is = spanOf(after);
    zoomAt(was.middle, camera.zoom + Math.log2(is.apart / was.apart));
    show(shifted(camera, is.middle[0] - was.middle[0], is.middle[1] - was.middle[1]));
  }, { signal });
  const lift = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId) || fingers.size) return;
    // Settling also covers a touch that stopped a glide half way.
    on.settle(dragged);
  };
  root.addEventListener("pointerup", lift, { signal });
  root.addEventListener("pointercancel", lift, { signal });
  root.addEventListener("click", event => {
    if (!dragged) return;
    dragged = false;
    event.stopPropagation();
    event.preventDefault();
  }, { signal, capture: true });
  root.addEventListener("wheel", event => {
    if (event.target instanceof Element && event.target.closest("[data-map-still]")) return;
    event.preventDefault();
    cancelAnimationFrame(frame);
    zoomAt(local(event), camera.zoom - event.deltaY * (event.deltaMode ? 0.05 : event.ctrlKey ? 0.01 : 0.002));
    clearTimeout(wheel);
    wheel = setTimeout(() => on.settle(true), 160);
  }, { signal, passive: false });
  root.addEventListener("keydown", event => {
    if (event.target instanceof Element && event.target.closest("button, a, [role='dialog']")) return;
    const step = Math.min(root.clientWidth, root.clientHeight) / 4;
    const move = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key];
    const zoom = { "+": 1, "=": 1, "-": -1 }[event.key];
    if (!move && !zoom || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    // Keys repeat, so they answer at once.
    go(move ? shifted(camera, move[0], move[1]) : { ...camera, zoom: Math.round(camera.zoom) + zoom! }, false, true);
  }, { signal });

  return { camera: () => camera, go: (target, smooth) => go(target, smooth), stop() { cancelAnimationFrame(frame); clearTimeout(wheel); controller.abort(); } };
}

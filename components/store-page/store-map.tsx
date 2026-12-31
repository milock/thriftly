import type { ListedStore } from "@/lib/enriched-store";

const W = 400, H = 300, SIDE = 34, TOP = 52, TYPE = 14.5;
type Neighbor = Pick<ListedStore, "name" | "location"> & { local: boolean; miles: number };
type Label = { x: number; y: number; anchor: "start" | "middle" | "end"; text: string; strong?: boolean };

/** Fits the shop and its neighbors to the box and finds room for a few names and one ring. */
function plan(center: ListedStore["location"], street: string, nearby: readonly Neighbor[]) {
  const east = Math.cos(center.lat * Math.PI / 180) * 69.17;
  const at = nearby.map(({ location }) => [(location.lon - center.lon) * east, (center.lat - location.lat) * 69.05]);
  /** The scale and center that fit every shop, and a whole ring of this many miles. */
  const fit = (ring: number) => {
    const xs = [-ring, ring, ...at.map(([x]) => x)], ys = [-ring, ring, ...at.map(([, y]) => y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const scale = Math.min((W - 2 * SIDE) / Math.max(right - left, 0.2), (H - 2 * TOP) / Math.max(bottom - top, 0.2));
    return { ring, scale, cx: W / 2 - (left + right) / 2 * scale, cy: H / 2 - (top + bottom) / 2 * scale };
  };
  // The widest ring that leaves the shops spread out. A ring cut off by the edge measures nothing.
  const plain = fit(0);
  const { ring, scale, cx, cy } = [10, 5, 2, 1, 0.5, 0.25].map(fit).find(f => f.scale >= plain.scale * 0.7 && f.ring * f.scale >= 30) ?? plain;
  // A shop next door steps out from under the center dot.
  const dots = at.map(([mx, my], i) => {
    const x = mx * scale, y = my * scale, far = Math.hypot(x, y), push = far < 18 ? 18 / (far || 1) : 1;
    return { x: cx + (far ? x * push : 18), y: cy + y * push, ...nearby[i] };
  });
  const taken = [[cx - 10, cy - 10, cx + 10, cy + 10], ...dots.map(({ x, y }) => [x - 9, y - 11, x + 9, y + 11])];
  const free = (b: number[]) => b[0] > 8 && b[2] < W - 8 && b[1] > TOP - 24 && b[3] < H - TOP + 24 && !taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const label = (x: number, y: number, text: string, gap: number, strong?: boolean): Label | null => {
    const width = text.length * TYPE * (strong ? 0.58 : 0.54);
    const spots: [Label["anchor"], number, number][] = [["start", x + gap, y], ["end", x - gap, y], ["middle", x, y - gap - 10], ["middle", x, y + gap + 10]];
    for (const [anchor, lx, ly] of spots) {
      const start = anchor === "start" ? lx : anchor === "end" ? lx - width : lx - width / 2;
      const box = [start - 3, ly - 9, start + width + 3, ly + 9];
      if (free(box)) { taken.push(box); return { x: lx, y: ly, anchor, text, strong }; }
    }
    return null;
  };
  const labels = [label(cx, cy, street, 14, true)];
  for (const { x, y, name } of [...dots].sort((a, b) => Number(b.local) - Number(a.local) || a.miles - b.miles)) {
    if (labels.filter(Boolean).length === 4) break;
    if (name.length <= 26) labels.push(label(x, y, name, 11));
  }
  const r = ring * scale;
  for (const [ux, uy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7]]) {
    const x = cx + ux * r, y = cy + uy * r;
    if (r && free([x - 20, y - 9, x + 20, y + 9])) return { cx, cy, dots, r, labels: [...labels, { x, y, anchor: "middle" as const, text: `${ring} mi` }] };
  }
  return { cx, cy, dots, r: 0, labels };
}

/**
 * Stands in for a photo: this shop, the ones around it and one distance ring, all from our
 * own coordinates. The lists further down say the same in words, so it is hidden from
 * screen readers. Needs two neighbors to be worth drawing.
 */
export function StoreMap({ location, street, nearby }: { location: ListedStore["location"]; street: string; nearby: readonly Neighbor[] }) {
  const { cx, cy, dots, r, labels } = plan(location, street.replace(/\s(ste|suite|unit|apt|bldg|#).*$/i, ""), nearby);
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      {r > 0 && <circle cx={cx} cy={cy} r={r} className="fill-none stroke-foreground/20" />}
      {dots.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r={5} className="fill-muted-foreground" />)}
      <circle cx={cx} cy={cy} r={8} className="fill-foreground" />
      {labels.map((l, i) => l && <text key={i} x={l.x} y={l.y} dy="0.35em" textAnchor={l.anchor} fontSize={TYPE} fontWeight={l.strong ? 600 : 400} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke" className="fill-foreground stroke-muted">{l.text}</text>)}
    </svg>
  );
}

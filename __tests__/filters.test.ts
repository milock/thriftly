import { describe, it, expect, vi } from "vitest";
import { applyFilters, DEFAULT_FILTERS } from "@/lib/filters";
import type { ScoredStore } from "@/lib/types";

function store(id: string, total: number, distanceMiles: number): ScoredStore {
  return {
    id, name: id, location: { lat: 0, lon: 0 }, distanceMiles,
    score: { total, factors: {} as ScoredStore["score"]["factors"], catchment: { tractCount: 1, population: 100 } },
  };
}

describe("applyFilters", () => {
  const stores = [store("a", 80, 2), store("b", 40, 1), store("c", 90, 30)];

  it("filters by radius and min score, sorts by score", () => {
    const out = applyFilters(stores, { ...DEFAULT_FILTERS, radiusMiles: 10, minScore: 50 });
    expect(out.map((s) => s.id)).toEqual(["a"]);
  });

  it("sorts by distance", () => {
    const out = applyFilters(stores, { ...DEFAULT_FILTERS, radiusMiles: 50, sort: "distance" });
    expect(out.map((s) => s.id)).toEqual(["b", "a", "c"]);
  });

  it("gives a local shop a small head start by distance, and none by score", () => {
    const near = [store("chain", 80, 2), store("local", 40, 2.5), store("far local", 60, 9), store("chain b", 70, 6)];
    const isLocal = (shop: ScoredStore) => shop.id.includes("local");
    const order = (sort: "distance" | "score") => applyFilters(near, { ...DEFAULT_FILTERS, radiusMiles: 50, sort }, { isLocal }).map((s) => s.id);
    expect(order("distance")).toEqual(["local", "chain", "chain b", "far local"]);
    expect(order("score")).toEqual(["chain", "chain b", "far local", "local"]);
  });
});


it("open-now filter includes only stores with confirmed local hours", () => {
  const known = { ...store("known", 80, 2), openingHours: "24/7", timezone: "America/Los_Angeles" };
  const unknown = { ...store("unknown", 80, 2), openingHours: "24/7" };
  vi.useFakeTimers({ now: new Date("2026-05-20T19:00:00Z") });
  try {
    expect(applyFilters([known, unknown], { ...DEFAULT_FILTERS, openNowOnly: true }).map((s) => s.id)).toEqual(["known"]);
  } finally { vi.useRealTimers(); }
});

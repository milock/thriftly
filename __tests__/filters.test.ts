import { describe, it, expect, vi } from "vitest";
import { applyFilters, DEFAULT_FILTERS } from "@/lib/filters";
import type { ScoredStore } from "@/lib/types";
import { testScore, UNSCORED } from "./helpers";

function store(id: string, total: number, distanceMiles: number): ScoredStore {
  return {
    id, name: id, location: { lat: 0, lon: 0 }, distanceMiles,
    score: testScore(total),
  };
}

describe("applyFilters", () => {
  const stores = [store("a", 80, 2), store("b", 40, 1), store("c", 90, 30)];

  it("filters by radius and min score, sorts by score", () => {
    const out = applyFilters(stores, { ...DEFAULT_FILTERS, radiusMiles: 10, minScore: 50 });
    expect(out.map((s) => s.id)).toEqual(["a"]);
  });

  it("breaks a tie by distance, puts unscored stores last, and leaves them out only under a minimum score", () => {
    const mixed = [store("far", 80, 9), store("near", 80, 1), { ...store("new", 0, 2), score: UNSCORED }, store("low", 40, 1)];
    expect(applyFilters(mixed, DEFAULT_FILTERS).map((s) => s.id)).toEqual(["near", "far", "low", "new"]);
    expect(applyFilters(mixed, { ...DEFAULT_FILTERS, minScore: 50 }).map((s) => s.id)).toEqual(["near", "far"]);
  });

  it("shows thrift and resale shops, antique stores, or both", () => {
    const mixed = [store("thrift", 80, 1), { ...store("consign", 70, 1), category: "Consignment shop" }, { ...store("mall", 90, 1), category: "Antique store" }, { ...store("chairs", 60, 1), category: "Antique furniture store" }];
    const ids = (kind: "thrift" | "antique" | null) => applyFilters(mixed, { ...DEFAULT_FILTERS, kind }).map((s) => s.id);
    expect(ids(null)).toEqual(["mall", "thrift", "consign", "chairs"]);
    expect(ids("thrift")).toEqual(["thrift", "consign"]);
    expect(ids("antique")).toEqual(["mall", "chairs"]);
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

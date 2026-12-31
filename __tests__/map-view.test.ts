import { describe, expect, it } from "vitest";
import { centerOn, fitRadius, fromWorld, middleOf, moveInside, pixelsPerMile, placeStores, shifted, sight, toScreen, toWorld } from "@/components/map/view";

const sanDiego = { lat: 32.7157, lon: -117.1611 }, size = { width: 390, height: 600 };

describe("the camera", () => {
  it("goes from the ground to pixels and back", () => {
    const back = fromWorld(toWorld(sanDiego, 12), 12);
    expect(back.lat).toBeCloseTo(sanDiego.lat, 8);
    expect(back.lon).toBeCloseTo(sanDiego.lon, 8);
  });
  it("puts its center in the middle of the screen and moves with the hand", () => {
    const camera = { center: sanDiego, zoom: 11 };
    expect(toScreen(sanDiego, camera, size)).toEqual([195, 300]);
    const [x, y] = toScreen(sanDiego, shifted(camera, 40, -25), size);
    expect(x).toBeCloseTo(235, 4);
    expect(y).toBeCloseTo(275, 4);
  });
  it("shows a search radius as large as whole zooms allow", () => {
    for (const miles of [1, 5, 15, 50, 100]) for (const width of [320, 390, 1000]) {
      const { zoom } = fitRadius(sanDiego, miles, { width, height: 800 });
      const across = 2 * miles * pixelsPerMile(sanDiego.lat, zoom), room = Math.min(width, 800);
      expect(Number.isInteger(zoom)).toBe(true);
      expect(across).toBeLessThanOrEqual(room * 1.1);
      if (zoom < 16) expect(across * 2).toBeGreaterThan(room * 1.1);
    }
  });
  it("centers a search above the controls, and finds that center again", () => {
    const covered = 120, camera = fitRadius(sanDiego, 15, size, covered);
    const [x, y] = toScreen(sanDiego, camera, size);
    expect(x).toBeCloseTo(195, 4);
    expect(y).toBeCloseTo((600 - covered) / 2, 4);
    expect(middleOf(camera, covered).lat).toBeCloseTo(sanDiego.lat, 8);
    expect(centerOn(sanDiego, 12, 0)).toEqual({ center: sanDiego, zoom: 12 });
    const { left, top, right, bottom } = sight(camera, size, covered), [wx, wy] = toWorld(sanDiego, camera.zoom);
    expect([(left + right) / 2 - wx, (top + bottom) / 2 - wy].map(Math.round)).toEqual([0, 0]);
  });
  it("steps back when the controls leave too little height", () => {
    const low = { width: 390, height: 360 };
    expect(fitRadius(sanDiego, 15, low, 200).zoom).toBeLessThan(fitRadius(sanDiego, 15, low).zoom);
  });
});

describe("crowded markers", () => {
  it("numbers every store that has room, where it is", () => {
    expect(placeStores([[0, 0], [100, 0], [0, 200]])).toEqual([0, 1, 2].map(() => ({ numbered: true, dx: 0, dy: 0, hit: 44 })));
  });
  it("gives the number to the store higher in the list and keeps the others in sight", () => {
    const points = Array.from({ length: 9 }, (_, i): [number, number] => [500 + i % 3 * 4, 500 + Math.floor(i / 3) * 4]);
    const placed = placeStores(points);
    expect(placed.map(store => store.numbered)).toEqual([true, ...Array(8).fill(false)]);
    const at = placed.map(({ dx, dy }, i) => [points[i][0] + dx, points[i][1] + dy]);
    for (let i = 1; i < at.length; i++) {
      expect(Math.hypot(at[i][0] - at[0][0], at[i][1] - at[0][1])).toBeGreaterThan(12);
      expect(Math.hypot(placed[i].dx, placed[i].dy)).toBeLessThan(24);
      expect(placed[i].hit).toBeGreaterThanOrEqual(24);
    }
  });
  it("separates two shops at one address", () => {
    const [first, second] = placeStores([[10, 10], [10, 10]]);
    expect(first.numbered).toBe(true);
    expect(second.numbered).toBe(false);
    expect(Math.hypot(second.dx, second.dy)).toBeGreaterThan(19);
  });
});

describe("bringing a pin into view", () => {
  const room = { left: 10, top: 10, right: 300, bottom: 400 };
  it("leaves the map alone when everything already shows", () => {
    expect(moveInside({ left: 20, top: 20, right: 60, bottom: 80 }, room)).toEqual([0, 0]);
  });
  it("moves only as far as it must", () => {
    expect(moveInside({ left: 290, top: 390, right: 330, bottom: 450 }, room)).toEqual([-30, -50]);
    expect(moveInside({ left: -20, top: 5, right: 20, bottom: 60 }, room)).toEqual([30, 5]);
  });
});

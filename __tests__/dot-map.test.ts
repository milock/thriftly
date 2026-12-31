import {describe, expect, it} from 'vitest';
import {thin, COUNTRY, decodeWeek, dotPath, encodeWeek, fitFrame, furthestMiles, groupByHours, INSETS, markerOpen, naturalAspect, openGroups, placeCenter, placeMarkers, placeNames, projectCountry, ringMiles, spread, type Point} from '@/lib/dot-map';
import {parseHours} from '@/lib/hours';
import {allBundledStores} from '@/lib/locate';

const gapBetween = (points: readonly Point[]) => {
  let least = Infinity;
  points.forEach((a, i) => points.slice(i + 1).forEach(b => { least = Math.min(least, Math.hypot(a[0] - b[0], a[1] - b[1])); }));
  return least;
};
const stores = allBundledStores();

describe('country projection', () => {
  const seattle = projectCountry({lat: 47.61, lon: -122.33})!, miami = projectCountry({lat: 25.76, lon: -80.19})!;
  const boston = projectCountry({lat: 42.36, lon: -71.06})!, diego = projectCountry({lat: 32.72, lon: -117.16})!;

  it('puts north up and west on the left', () => {
    expect(seattle[1]).toBeLessThan(diego[1]);
    expect(seattle[0]).toBeLessThan(boston[0]);
    expect(miami[1]).toBeGreaterThan(boston[1]);
  });
  it('keeps distances in proportion', () => {
    // Great-circle miles: Seattle to Miami 2,734, San Diego to Boston 2,588.
    const drawn = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    expect(drawn(seattle, miami) / drawn(diego, boston)).toBeCloseTo(2734 / 2588, 1);
  });
  it('puts Alaska and Hawaii in their insets', () => {
    const cities = {AK: [{lat: 61.22, lon: -149.9}, {lat: 58.3, lon: -134.42}, {lat: 64.84, lon: -147.72}], HI: [{lat: 21.31, lon: -157.86}, {lat: 19.71, lon: -155.08}, {lat: 21.98, lon: -159.37}]};
    for (const {code, x, y, width, height} of INSETS) for (const city of cities[code]) {
      const at = projectCountry(city)!;
      expect(at[0]).toBeGreaterThan(x); expect(at[0]).toBeLessThan(x + width);
      expect(at[1]).toBeGreaterThan(y); expect(at[1]).toBeLessThan(y + height);
    }
  });
  it('leaves out places it cannot draw', () => {
    expect(projectCountry({lat: 18.47, lon: -66.11})).toBeNull();
    expect(projectCountry({lat: 51.5, lon: -0.12})).toBeNull();
  });
  it('places every published store inside the picture', () => {
    for (const store of stores) {
      const at = projectCountry(store.location);
      expect(at, store.id).not.toBeNull();
      expect(at![0] > 0 && at![0] < COUNTRY.width && at![1] > 0 && at![1] < COUNTRY.height, store.id).toBe(true);
    }
  });
});

describe('fitted frame', () => {
  const points = [{lat: 32.5, lon: -117.3}, {lat: 33.1, lon: -116.8}];
  it('shows every place with room around it', () => {
    for (const aspect of [0.9, 1, 2]) for (const point of points) for (const v of fitFrame(points, {aspect, padding: 0.1}).place(point)) {
      expect(v).toBeGreaterThanOrEqual(9.99); expect(v).toBeLessThanOrEqual(90.01);
    }
  });
  it('draws a mile the same length both ways', () => {
    const {place, milesAcross} = fitFrame(points, {aspect: 2});
    const lat = 32.8, [x, y] = place({lat, lon: -117});
    const north = place({lat: lat + 10 / 69.05, lon: -117}), east = place({lat, lon: -117 + 10 / (69.05 * Math.cos(lat * Math.PI / 180))});
    expect(east[0] - x).toBeCloseTo(10 / milesAcross * 100, 5);
    expect((y - north[1]) / 2).toBeCloseTo(10 / milesAcross * 100, 5);
  });
  it('copes with one store and with none', () => {
    expect(fitFrame([points[0]]).place(points[0])).toEqual([50, 50]);
    expect(fitFrame([]).milesAcross).toBeGreaterThan(0);
  });
  it('takes the shape of the ground, within limits', () => {
    expect(naturalAspect([{lat: 35, lon: -90}, {lat: 36, lon: -82}])).toBe(2.2);
    const tall = Array.from({length: 20}, (_, i) => ({lat: 25 + i / 2, lon: -80 - i % 2 / 2}));
    expect(naturalAspect(tall)).toBe(0.9);
    expect(naturalAspect(tall.slice(0, 6))).toBe(1.5);
    expect(naturalAspect([points[0]])).toBeGreaterThan(0);
  });
  it('rings a center at round distances', () => {
    expect(ringMiles(14)).toEqual([5, 10]);
    expect(ringMiles(3.2)).toEqual([1, 2, 3]);
    expect(ringMiles(7)).toEqual([2, 4, 6]);
    expect(Math.round(furthestMiles(points[0], points))).toBe(51);
  });
});

describe('keeping dots apart', () => {
  it('parts dots that overlap, even on the same spot, the same way each time', () => {
    const crowd: Point[] = [...Array.from({length: 12}, (): Point => [50, 50]), [52, 51], [90, 90]];
    const apart = spread(crowd, 8);
    expect(gapBetween(apart)).toBeGreaterThan(7.9);
    expect(apart[13]).toEqual([90, 90]);
    expect(spread(crowd, 8)).toEqual(apart);
  });
  it('stays inside its bounds and clear of a fixed point', () => {
    const apart = spread([[1, 1], [1, 1], [20, 20]], 8, {width: 40, height: 40, margin: 4}, {clear: [[20, 20]]});
    for (const [x, y] of apart) { expect(x).toBeGreaterThanOrEqual(4); expect(y).toBeGreaterThanOrEqual(4); }
    expect(Math.hypot(apart[2][0] - 20, apart[2][1] - 20)).toBeGreaterThan(7.9);
  });
  it('lets dots overlap before it moves one out of its city', () => {
    const crowd = Array.from({length: 200}, (_, i): Point => [50 + i % 3, 50 + i % 2]);
    const apart = spread(crowd, 6, undefined, {reach: 12});
    apart.forEach(([x, y], i) => expect(Math.hypot(x - crowd[i][0], y - crowd[i][1])).toBeLessThan(12.01));
  });
  it('writes every dot into the path', () => {
    const points: Point[] = [[12, 40], [3, 9], [12, 7], [700, 2]];
    let x = 0, y = 0;
    const back = [...dotPath(points).matchAll(/m(-?\d+) ?(-?\d+)h0/g)].map(([, dx, dy]): Point => [x += Number(dx), y += Number(dy)]);
    expect(back.sort()).toEqual([...points].sort());
  });
});

describe('hours in the page', () => {
  const zone = 'America/New_York', at: Point = [10, 10];
  const wednesday = (time: string) => new Date(`2027-01-13T${time}:00-05:00`);

  it('packs a week and gets the same week back', () => {
    expect(encodeWeek(parseHours('Mo-Sa 10:00-20:00; Su 10:00-18:00')!)).toBe('61428 11420');
    for (const hours of ['Mo-Tu 09:00-21:00; Th-Sa 09:15-21:45', 'Mo-Su 09:00-12:00,13:00-18:00', '24/7']) {
      const week = parseHours(hours)!;
      expect(decodeWeek(encodeWeek(week)!)).toEqual(week);
    }
  });
  it('does not round a time it cannot hold', () => {
    expect(encodeWeek(parseHours('Mo-Su 09:10-18:00')!)).toBeNull();
    expect(groupByHours([{at, hours: 'Mo-Su 09:10-18:00', timezone: zone}]).unknown.count).toBe(1);
  });
  it('counts a store without hours or a time zone as unknown', () => {
    const {groups, unknown} = groupByHours([{at}, {at, hours: 'Mo-Su 09:00-18:00'}, {at, hours: 'Mo-Su 09:00-18:00', timezone: zone}]);
    expect(unknown.count).toBe(2);
    expect(groups.map(group => group.count)).toEqual([1]);
  });
  it('lists time zones from east to west', () => {
    const hours = 'Mo-Su 09:00-18:00';
    expect(groupByHours([{at: [5, 5], hours, timezone: 'America/Los_Angeles'}, {at: [900, 5], hours, timezone: zone}]).zones).toEqual([zone, 'America/Los_Angeles']);
  });
  it('opens at the opening minute and closes at the closing minute', () => {
    const grouped = groupByHours([{at, hours: 'We 09:00-18:00', timezone: zone}]);
    expect(['08:59', '09:00', '17:59', '18:00'].map(time => openGroups(grouped, wednesday(time)).size)).toEqual([0, 1, 1, 0]);
    expect(openGroups(grouped, new Date('2027-01-14T12:00:00-05:00')).size).toBe(0);
  });
  it('says nothing is open on a holiday', () => {
    const noon = new Date('2026-12-31T12:00:00-05:00');
    expect(openGroups(groupByHours([{at, hours: '24/7', timezone: zone}]), noon).size).toBe(0);
    expect(markerOpen('24/7', zone, noon)).toBe(false);
    expect(markerOpen('24/7', zone, wednesday('12:00'))).toBe(true);
    expect(markerOpen(undefined, zone, wednesday('12:00'))).toBe(false);
  });
  it('agrees with the store page for every published store', () => {
    const listed = stores.map(store => ({at: projectCountry(store.location)!, hours: store.openingHours, timezone: store.timezone}));
    const grouped = groupByHours(listed);
    for (const now of ['2027-01-13T14:00:00Z', '2027-01-13T19:00:00Z', '2027-01-17T01:00:00Z', '2027-07-04T19:00:00Z'].map(time => new Date(time))) {
      const lit = [...openGroups(grouped, now)].reduce((sum, i) => sum + grouped.groups[i].count, 0);
      expect(lit).toBe(listed.filter(store => markerOpen(store.hours, store.timezone, now)).length);
    }
  });
});

describe('markers', () => {
  const crowd = Array.from({length: 60}, (_, i): Point => [45 + (i * 7) % 11, 45 + (i * 5) % 13]);
  it('keeps sixty crowded markers from covering each other, on a phone and a desktop', () => {
    for (const width of [320, 512]) {
      const placed = placeMarkers(crowd, width);
      expect(gapBetween(placed.map(({x, y}): Point => [x / 100 * width, y / 100 * width]))).toBeGreaterThan(26);
      for (const {x, y, hit} of placed) {
        expect(x > 0 && x < 100 && y > 0 && y < 100).toBe(true);
        expect(hit).toBeGreaterThanOrEqual(24); expect(hit).toBeLessThanOrEqual(44);
      }
    }
  });
  it('leaves a lone marker in place with a full tap area, and ties a moved one to its place', () => {
    expect(placeMarkers([[20, 30]], 320)).toEqual([{x: 20, y: 30, hit: 44}]);
    expect(placeMarkers(crowd, 320).some(marker => marker.from)).toBe(true);
  });
  it('keeps markers off the name at the center', () => {
    for (const width of [300, 512]) {
      const {spot, clear} = placeCenter([50, 50], 'San Diego', crowd, width);
      expect(spot).toBeDefined();
      for (const {x, y} of placeMarkers(crowd, width, 1, clear)) for (const [cx, cy] of clear) expect(Math.hypot(x - cx, y - cy) / 100 * width).toBeGreaterThan(21);
    }
    expect(placeCenter([50, 50], undefined, crowd, 300)).toEqual({clear: [[50, 50]]});
  });
  it('prints a name only where it fits', () => {
    const at: Point[] = [[10, 50], [95, 50], [95, 52]];
    const [first, second, third] = placeNames(at, ['Reno', 'Tampa', 'A name far too long for this small map to hold'], 320);
    expect(first).toMatchObject({dx: 1, dy: 0});
    expect(second).toMatchObject({dx: -1, dy: 0});
    expect(third).toBeUndefined();
  });
  it('keeps a name off the stores, on its own side of them', () => {
    const cluster = Array.from({length: 25}, (_, i): Point => [50 + i % 5 * 2, 50 + Math.floor(i / 5) * 2]);
    const [west, south] = placeNames([[50, 54], [54, 58]], ['West', 'South'], 320, 1, cluster);
    expect(west).toMatchObject({dx: -1, dy: 0});
    expect(south!.dy).toBe(1);
  });
  it('gives the first name the room when two want it', () => {
    const at: Point[] = [[4, 50], [4, 51]];
    expect(placeNames(at, ['Oakland', 'Alameda'], 66, 2).map(Boolean)).toEqual([true, false]);
  });
});

describe('thin', () => {
  it('keeps the first point of each square where it is', () => {
    expect(thin([[1, 1], [2, 3], [7, 1], [1, 8]], 5)).toEqual([[1, 1], [7, 1], [1, 8]]);
  });
});

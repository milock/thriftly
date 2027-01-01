import maps from '@/data/city-maps.json';

/** The map picture of a big city, drawn by scripts/draw-city-maps.mts. `month` is when its scores were read. */
export type CityMapImage = {src: string; width: number; height: number; month: string; areas: string[]; stores: string[]};
export const cityMapImage = (slug: string): CityMapImage | undefined => (maps as Record<string, CityMapImage>)[slug];

/** What the picture shows, for its text and its structured data. */
export function pictureAlt({month, stores}: CityMapImage, city: string, locale: string) {
  return {
    city, stores: new Intl.ListFormat(locale, {type: 'unit'}).format(stores.slice(0, 3)),
    month: new Intl.DateTimeFormat(locale, {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(`${month}-15`)),
  };
}

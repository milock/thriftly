const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
export const hasGoogleMapsApiKey = Boolean(apiKey);

const googleLanguages: Record<string, string> = {
  "zh-Hans": "zh-CN",
  "zh-Hant": "zh-TW",
  tl: "fil",
};

let mapsLibrary: Promise<google.maps.MapsLibrary> | undefined;
let placesLibrary: Promise<google.maps.PlacesLibrary> | undefined;
let configured = false;

/** One key and one set of options, whichever Google library a page asks for first. */
async function configuredLoader(locale: string) {
  const { setOptions, importLibrary } = await import("@googlemaps/js-api-loader");
  if (!configured) {
    setOptions({ key: apiKey, language: googleLanguages[locale] ?? locale, region: "US", v: "weekly" });
    configured = true;
  }
  return importLibrary;
}

export function loadGoogleMaps(locale: string): Promise<google.maps.MapsLibrary> {
  if (!apiKey) return Promise.reject(new Error("Google Maps browser key is missing"));

  return mapsLibrary ??= configuredLoader(locale).then(importLibrary => importLibrary("maps")).catch(error => {
    mapsLibrary = undefined;
    throw error;
  });
}

/** Registers the Places UI Kit elements, which render Google's own live content. */
export function loadGooglePlaces(locale: string): Promise<google.maps.PlacesLibrary> {
  if (!apiKey) return Promise.reject(new Error("Google Maps browser key is missing"));

  return placesLibrary ??= configuredLoader(locale).then(importLibrary => importLibrary("places")).catch(error => {
    placesLibrary = undefined;
    throw error;
  });
}

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

const authFailureListeners = new Set<() => void>();
let authHookInstalled = false;

export function onGoogleMapsAuthFailure(listener: () => void) {
  authFailureListeners.add(listener);
  if (!authHookInstalled) {
    const original = window.gm_authFailure;
    window.gm_authFailure = () => {
      try {
        original?.();
      } finally {
        authFailureListeners.forEach(notify => notify());
      }
    };
    authHookInstalled = true;
  }
  return () => { authFailureListeners.delete(listener); };
}

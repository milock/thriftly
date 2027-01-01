import { MAP_COLORS } from "@/lib/map-style";
import type { LatLng } from "@/lib/types";
import type { Camera, Stage } from "./view";

export const googlePoint = ({ lat, lon }: LatLng): google.maps.LatLngLiteral => ({ lat, lng: lon });

/** Google's streets in the greys of our own map (lib/map-style.ts). Their shop pins are off, so every pin is a store in the list. */
const greys = (c: typeof MAP_COLORS["light" | "dark"]): google.maps.MapTypeStyle[] => [
  { elementType: "geometry", stylers: [{ color: c.ground }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: c.text }] },
  { elementType: "labels.text.stroke", stylers: [{ color: c.halo }] },
  { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: c.border }] },
  { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: c.strong }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: c.road }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: c.edge }] },
  { featureType: "road.local", elementType: "geometry.fill", stylers: [{ color: c.street }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: c.motorway }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: c.park }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: c.water }] },
];
export const LIGHT_MAP = greys(MAP_COLORS.light), DARK_MAP = greys(MAP_COLORS.dark);

export function googleStage(map: google.maps.Map, fallback: Camera): Stage {
  const camera = (): Camera => {
    const center = map.getCenter();
    return { center: center ? { lat: center.lat(), lon: center.lng() } : fallback.center, zoom: map.getZoom() ?? fallback.zoom };
  };
  return {
    camera,
    go({ center, zoom }, smooth) {
      const now = camera(), sameZoom = now.zoom === zoom;
      // Google glides here, and its glide gives way to the person's hand.
      if (smooth && sameZoom && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.panTo(googlePoint(center));
      else if (now.center.lat === center.lat && now.center.lon === center.lon) map.setZoom(zoom);
      else map.moveCamera({ center: googlePoint(center), zoom });
    },
  };
}

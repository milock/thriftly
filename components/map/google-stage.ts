import type { LatLng } from "@/lib/types";
import type { Camera, Stage } from "./view";

export const googlePoint = ({ lat, lon }: LatLng): google.maps.LatLngLiteral => ({ lat, lng: lon });

/** Google's streets, quiet enough to read our stores on. Their own shop pins are off, so every pin is a store in the list. */
const QUIET: google.maps.MapTypeStyle[] = [
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "transit", elementType: "labels.icon", stylers: [{ saturation: -100 }] },
];
export const LIGHT_MAP: google.maps.MapTypeStyle[] = [
  ...QUIET,
  { elementType: "geometry", stylers: [{ saturation: -55 }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ saturation: -80 }, { lightness: 20 }] },
];
export const DARK_MAP: google.maps.MapTypeStyle[] = [
  ...QUIET,
  { elementType: "geometry", stylers: [{ color: "#242428" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#b3b3ba" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1c1c1f" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#53535c" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#3d3d44" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#55555e" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#27332b" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#1b2837" }] },
];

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

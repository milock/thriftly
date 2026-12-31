import { NextResponse } from "next/server";
import { datasetGeneratedAt, nearestStore, searchStores } from "@/lib/locate";
import { isStoreFilterId, parseStoreFilterIds } from "@/lib/brands";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat") ?? NaN);
  const lon = Number(searchParams.get("lon") ?? NaN);
  let radiusMiles = parseFloat(searchParams.get("radius") ?? "25");
  const rawBrands = searchParams.get("brands");
  if (rawBrands && (rawBrands.length > 240 || rawBrands.split(',').some(id => !isStoreFilterId(id)))) {
    return NextResponse.json({error: 'unknown store brand'}, {status: 400});
  }
  const brandIds = parseStoreFilterIds(rawBrands);
  if (!searchParams.get("lat")?.trim() || !searchParams.get("lon")?.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: "valid lat and lon are required" }, { status: 400 });
  }
  // Clamp radius to a sane range so one request cannot ask for the whole country.
  radiusMiles = Number.isFinite(radiusMiles) ? Math.min(100, Math.max(0.5, radiusMiles)) : 25;

  try {
    const generatedAt = datasetGeneratedAt();
    const { stores, total } = searchStores({ lat, lon }, radiusMiles, brandIds);
    // Coverage gap: nothing in range. Hand back the single nearest store so the
    // UI can offer to jump to it instead of showing a dead end.
    if (stores.length === 0) {
      return NextResponse.json({ stores, total, generatedAt, nearest: nearestStore({ lat, lon }, brandIds) });
    }
    return NextResponse.json({ stores, total, generatedAt });
  } catch (err) {
    console.error("/api/stores failed", err);
    return NextResponse.json({ error: "Failed to load stores" }, { status: 502 });
  }
}

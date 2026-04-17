/** Default map center (placeholder until workouts store GPS). */
export const MAP_DEFAULT_CENTER = { latitude: 40.7128, longitude: -74.006 };

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Stable pseudo-coordinates for each workout so the map can show pins without lat/lng in the DB. */
export function coordinateForWorkout(id: string, index: number): { latitude: number; longitude: number } {
  const h = hashString(id);
  const angle = ((h % 360) / 360) * 2 * Math.PI;
  const radius = 0.0022 + (index % 10) * 0.00035;
  return {
    latitude: MAP_DEFAULT_CENTER.latitude + Math.sin(angle) * radius,
    longitude: MAP_DEFAULT_CENTER.longitude + Math.cos(angle) * radius,
  };
}

export function regionFromCoordinates(coords: { latitude: number; longitude: number }[]) {
  if (!coords.length) {
    return {
      ...MAP_DEFAULT_CENTER,
      latitudeDelta: 0.04,
      longitudeDelta: 0.04,
    };
  }
  let minLat = coords[0].latitude;
  let maxLat = coords[0].latitude;
  let minLng = coords[0].longitude;
  let maxLng = coords[0].longitude;
  for (const c of coords) {
    minLat = Math.min(minLat, c.latitude);
    maxLat = Math.max(maxLat, c.latitude);
    minLng = Math.min(minLng, c.longitude);
    maxLng = Math.max(maxLng, c.longitude);
  }
  const latPad = Math.max(0.008, (maxLat - minLat) * 0.35);
  const lngPad = Math.max(0.008, (maxLng - minLng) * 0.35);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.02, maxLat - minLat + latPad),
    longitudeDelta: Math.max(0.02, maxLng - minLng + lngPad),
  };
}

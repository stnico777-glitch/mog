export interface Coordinate {
  latitude: number;
  longitude: number;
  altitude?: number;
  timestamp?: number;
}

export function calculateDistance(coord1: Coordinate, coord2: Coordinate): number {
  const R = 3959;
  const dLat = toRadians(coord2.latitude - coord1.latitude);
  const dLon = toRadians(coord2.longitude - coord1.longitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coord1.latitude)) * Math.cos(toRadians(coord2.latitude)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateTotalDistance(coordinates: Coordinate[]): number {
  if (coordinates.length < 2) return 0;
  let totalDistance = 0;
  for (let i = 1; i < coordinates.length; i++) {
    const distance = calculateDistance(coordinates[i - 1], coordinates[i]);
    if (distance < 0.1) totalDistance += distance;
  }
  return totalDistance;
}

export function calculateElevationGain(coordinates: Coordinate[]): number {
  if (coordinates.length < 2) return 0;
  let elevationGain = 0;
  for (let i = 1; i < coordinates.length; i++) {
    const prevAlt = coordinates[i - 1].altitude || 0;
    const currAlt = coordinates[i].altitude || 0;
    const diff = currAlt - prevAlt;
    if (diff > 0) elevationGain += diff;
  }
  return elevationGain * 3.28084;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

export function calculatePace(distance: number, time: number): string {
  if (distance < 0.01) return '--:--';
  const paceInSeconds = time / distance;
  const minutes = Math.floor(paceInSeconds / 60);
  const seconds = Math.floor(paceInSeconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

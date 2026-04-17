export type RouteCoordinate = {
  latitude: number;
  longitude: number;
  altitude?: number;
  timestamp?: number;
};

export type RunSplit = {
  mile: number;
  pace: string;
  paceSeconds: number;
};

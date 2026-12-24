export interface ChunkEntry {
  cx: number;
  cz: number;
  file: string;
  kb: number;
}

export interface WorldManifest {
  city: string;
  origin: { name: string; lat: number; lon: number };
  chunkSize: number;
  bbox: { west: number; south: number; east: number; north: number };
  chunks: ChunkEntry[];
}

export interface GraphEdge {
  name: string;
  highway: string;
  surface: string;
  width: number;
  oneway: boolean;
  cycleContraflow: boolean;
  points: [number, number][];
}

export interface Landmark {
  name: string;
  x: number;
  z: number;
}

export interface WorldGraph {
  landmarks: Landmark[];
  edges: GraphEdge[];
}

export interface RoadQueryResult {
  x: number;
  z: number;
  heading: number;
  distance: number;
  streetName: string;
  surface: string;
  isCobble: boolean;
}
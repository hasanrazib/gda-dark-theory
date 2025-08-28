import { EventData } from "./EventData";
import { EdgeData } from "./EdgeData";

export interface Cluster {
  totalRadius: number;
  id: string;
  world: string;
  era: number;
  events: (EventData & { x?: number; y?: number })[];
  startDate: Date;
  endDate: Date;

  // layout and rendering
  x?: number;
  y?: number;
  size?: number; // logical size, i.e number of events in cluster
  radius?: number; // visual size

  anchors?: {
    top: [number, number];
    right: [number, number];
    bottom: [number, number];
    left: [number, number];
  }

  // edges
  edges?: ClusterEdge[];

  // characters
  characterRingMap?: Record<string, number>;
  characterAnchors?: Record<string, Record<string, [number, number]>>;
}

export interface ClusterEdge {
  weight?: any;
  source: string;
  target: string;
  sourceEventId: string;
  targetEventId: string;
  character: string;
  crossWorld: boolean;
  edge?: EdgeData;
}

export interface WorldBand {
  name: string;
  proportion: number;
}

export interface LayoutPositioning {
  width: any;
  xScale: d3.ScaleTime<number, number>;
  yTarget: (world: string) => number;
  height: number;
  bandOffsets: Record<string, number>;
  worldBands: WorldBand[];
}

export interface AnchorUsageMap {
  [clusterId: string]: Set<string>; // used labels like 'top', 'bottom', etc.
}

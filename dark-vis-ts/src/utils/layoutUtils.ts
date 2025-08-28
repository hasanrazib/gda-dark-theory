import * as d3 from "d3";
import { Cluster, ClusterEdge } from "../types/ClusterTypes";

import { CANVAS_WIDTH, CANVAS_HEIGHT } from "../config/CanvasConstants";
import { ANCHOR_YEARS } from "../config/TimelineConstants";
import { WORLD_BANDS } from "../config/WorldConstants";

/**
 * Returns a mapping of cluster ID to cluster object.
 */
export function mapClustersById(clusters: Cluster[]): Record<string, Cluster> {
  return Object.fromEntries(clusters.map((c) => [c.id, c]));
}

/**
 * Creates a scale that maps edge weights to stroke thickness.
 */
export function createThicknessScale(clusterEdges: ClusterEdge[]): d3.ScaleLinear<number, number> {
  const extent = d3.extent(clusterEdges, (d) => d.weight) as [number, number];
  return d3.scaleLinear().domain(extent).range([5, 12]);
}

/**
 * Returns the CSS class name for a given cluster edge.
 */
export function getEdgeClass(edge: ClusterEdge): string {
  return edge.crossWorld ? "cluster-edge cross-world" : "cluster-edge";
}

/**
 * Checks if a cluster has a valid position.
 */
export function isClusterPositioned(cluster?: Cluster): cluster is Cluster & { x: number; y: number } {
  return !!cluster && cluster.x !== undefined && cluster.y !== undefined;
}

/**
 * Checks if a cluster has all layout and visual properties defined.
 */
export function isFullyPositioned(
  cluster: Cluster
): cluster is Cluster & {
  x: number;
  y: number;
  size: number;
  radius: number;
} {
  return (
    cluster.x !== undefined &&
    cluster.y !== undefined &&
    cluster.size !== undefined &&
    cluster.radius !== undefined
  );
}


export function setupLayout(
    svg: d3.Selection<SVGSVGElement, unknown, null, undefined>
): {
    g: d3.Selection<SVGGElement, unknown, null, undefined>;
    margin: { top: number; right: number; bottom: number; left: number };
    paddingX: number;
    width: number;
    height: number;
    xScale: d3.ScaleTime<number, number>;
    yTarget: (world: string) => number;
    worlds: string[];
    color: d3.ScaleOrdinal<string, string>;
    bandOffsets: Record<string, number>;
    worldBands: { name: string; proportion: number; color: string }[];
} {
    const margin = { top: 40, right: 30, bottom: 40, left: 120 };
    const paddingX = 70;

    const width = CANVAS_WIDTH - margin.left - margin.right;
    const height = CANVAS_HEIGHT - margin.top - margin.bottom;

    const g = svg
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`)
        .attr("overflow", "visible");

    // set up bands for different worlds
    const worldBands = WORLD_BANDS;
    const worlds = worldBands.map((w) => w.name);

    const bandOffsets: Record<string, number> = {};
    let accHeight = 0;
    for (const band of worldBands) {
        bandOffsets[band.name] = accHeight;
        accHeight += band.proportion * height;
    }

    const color = d3.scaleOrdinal(d3.schemeCategory10).domain(worlds);

    const xScale = d3
        .scaleTime()
        .domain([ // include dummy years
            new Date(Math.min(...ANCHOR_YEARS), 0, 1),
            new Date(Math.max(...ANCHOR_YEARS), 0, 1)
        ])
        .range([paddingX, width - paddingX]); // add padding

    const yTarget = (world: string): number => {
        const offset = bandOffsets[world] ?? 0;
        const band = worldBands.find((w) => w.name === world);
        const bandHeight = band ? band.proportion * height : 0;
        return offset + bandHeight / 2;
    };

    return {
        g,
        margin,
        paddingX,
        width,
        height,
        xScale,
        yTarget,
        worlds,
        color,
        bandOffsets,
        worldBands,
    };
}


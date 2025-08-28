import * as d3 from "d3";
import { EventData } from "../types/EventData";
import { EdgeData } from "../types/EdgeData";
import { GraphImplementation } from "../types/GraphImplementation";
import { Cluster, ClusterEdge } from "../types/ClusterTypes";

import {
    clusterBuilder,
    computeClusterLinks,
    computeClusterPositions,
    computeEdgeAnchors,
    logSpecialEdgeTypes
} from "../utils/clusterBuilder";

import {
    mapClustersById,
    isClusterPositioned,
    isFullyPositioned,
    setupLayout
} from "../utils/layoutUtils";

import "../styles/MetaCluster.css";
import { drawClusterVisualization } from "../utils/clusterDrawer";
import { ANCHOR_YEARS } from "../config/TimelineConstants";
import { defineArrowMarker, renderCrossWorldEdge, renderIntraWorldEdge } from "../utils/pathUtils";


export const MetaCluster: GraphImplementation = {
    render(
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        events: EventData[],
        edges: EdgeData[]
    ): void {
        svg.selectAll("*").remove();

        const layout = setupLayout(svg);

        const computedClusters = clusterBuilder(events);

        computeClusterPositions(computedClusters, layout);

        // === Assign SourceCluster and TargetCluster based on event IDs ===
        const clusterByEventId: Record<string, string> = {};
        for (const cluster of computedClusters) {
            for (const event of cluster.events) {
                clusterByEventId[event.ID] = cluster.id;
            }
        }

        edges.forEach((edge) => {
            edge.SourceCluster = clusterByEventId[edge.Source];
            edge.TargetCluster = clusterByEventId[edge.Target];
        });

        const yearToXs: Record<number, number[]> = {};

        computedClusters.forEach((cluster) => {
            const year = cluster.events[0]?.Date.getFullYear();
            const x = cluster.x;

            if (year && x !== undefined) {
                if (!yearToXs[year]) yearToXs[year] = [];
                yearToXs[year].push(x);
            }
        });

        const yearToAvgX: Record<number, number> = {};
        ANCHOR_YEARS.forEach((year) => {
            const xs = yearToXs[year];
            if (xs?.length) {
                const avg = d3.mean(xs);
                if (avg !== undefined) {
                    yearToAvgX[year] = avg;
                }
            }
        });

        drawBackground(layout);
        drawTimeline(layout);
        drawLabels(layout, yearToAvgX);

        const clusterLinks = computeClusterLinks(computedClusters, edges);

        const edgeMap = new Map<string, ClusterEdge[]>();

        for (const edge of clusterLinks) {
            if (!edgeMap.has(edge.source)) edgeMap.set(edge.source, []);
            edgeMap.get(edge.source)!.push(edge);
        }

        for (const cluster of computedClusters) {
            cluster.edges = edgeMap.get(cluster.id) ?? [];
        }

        drawClusters(layout, computedClusters, edges);

        for (const cluster of computedClusters) {
            if (isFullyPositioned(cluster)) {
                cluster.anchors = computeEdgeAnchors(cluster);
            }
        }

        drawClusterEdges(layout, clusterLinks, computedClusters);
        logSpecialEdgeTypes(clusterLinks);
        layout.g.selectAll(".cluster").raise();

    },
};

// helper functions

function drawBackground(layout: ReturnType<typeof setupLayout>): void {
    const { worldBands, bandOffsets, width, height } = layout;
    const bleed = 1000; // extend left and right beyond viewBox

    layout.g
        .selectAll(".band-bg")
        .data(worldBands)
        .enter()
        .append("rect")
        .attr("class", "band-bg")
        .attr("x", -bleed)
        .attr("y", (d) => bandOffsets[d.name])
        .attr("width", width + 2 * bleed)
        .attr("height", (d) => d.proportion * height)
        .attr("fill", (d) => d.color)
        .attr("data-world", (d) => d.name)
        .lower();
}

function drawTimeline(layout: ReturnType<typeof setupLayout>): void {
    const { yTarget, paddingX, width } = layout;

    // draw timeline in the middle
    layout.g
        .append("line")
        .attr("class", "timeline-line")
        .attr("x1", paddingX)
        .attr("x2", width - paddingX)
        .attr("y1", yTarget("Timeline"))
        .attr("y2", yTarget("Timeline"));
}

function drawLabels(
    layout: ReturnType<typeof setupLayout>,
    yearToAvgX?: Record<number, number>
): void {
    const { xScale, yTarget, worldBands } = layout;

    // tick lines for anchor years
    const years = ANCHOR_YEARS.map((year) => new Date(year, 0, 1));
    // only display year
    const formatYear = d3.timeFormat("%Y");
    const dummyYears = new Set([1870, 2060]);

    layout.g
        .selectAll(".timeline-label")
        .data(years)
        .enter()
        .append("text")
        .attr("class", "timeline-label")
        .attr("x", (d) =>
            yearToAvgX?.[d.getFullYear()] !== undefined
                ? yearToAvgX[d.getFullYear()]
                : xScale(d))
        .attr("y", yTarget("Timeline"))
        .attr("text-anchor", "middle")
        .style("visibility", (d) => // hide dummy years
            dummyYears.has(d.getFullYear()) ? "hidden" : "visible"
        )
        .text((d) => formatYear(d));

    // draw labels for different worlds periodically across the width
    const repeatStep = 3500; // horizontal distance between repetitions
    const numRepeats = 3;
    const offset = 1000;
    worldBands.forEach((band) => {
        const y = yTarget(band.name);

        for (let i = 0; i <= numRepeats; i++) {
            layout.g
                .append("text")
                .attr("class", "world-label")
                .attr("x", i * repeatStep + offset)
                .attr("y", y)
                .text(band.name.toUpperCase())
                .attr("text-anchor", "middle")
                .attr("dominant-baseline", "middle");
        }
    });
}

function drawClusters(
    layout: ReturnType<typeof setupLayout>,
    clusters: Cluster[],
    edges: EdgeData[],
): void {
    const { g, worldBands, height } = layout;

    clusters.forEach((cluster) => {
        // Skip if position or size is missing
        if (cluster.x === undefined || cluster.y === undefined || cluster.size === undefined) {
            return;
        }
        const { x, y, size } = cluster;

        // Calculate max space in this world band
        const band = worldBands.find((w) => w.name === cluster.world);
        const bandHeight = band ? band.proportion * height : 0;
        const maxVisualRadius = bandHeight / 2 - 4; // padding from top/bottom

        // Estimate radius for this cluster (based on event count)
        const baseRadius = Math.min(60 + size * 0.5, maxVisualRadius * 0.8);
        const radiusStep = Math.min(20 + size * 0.1, maxVisualRadius / 5);

        // store radius in cluster
        cluster.radius = baseRadius;

        // Filter edges: only "Succesfull Time Travel" and within this cluster
        const clusterEventIDs = new Set(cluster.events.map((e) => +e.ID));
        const filteredEdges = edges.filter(
            (edge) =>
                clusterEventIDs.has(+edge.Source) &&
                clusterEventIDs.has(+edge.Target)
        );
        console.log("Anchors for cluster", cluster.id, cluster.characterAnchors); // TODO remove

        // filter cross-cluster time travel edges
        // Collect relevant time travel edges for this cluster
        const timeTravelEdges = edges.filter(
            (e) =>
                e.Type?.toLowerCase().includes("time travel") &&
                (e.SourceCluster === cluster.id || e.TargetCluster === cluster.id)
        );
        console.log(" time travel edge", timeTravelEdges);
        console.log("Sample time travel edge", timeTravelEdges?.[0]);
        // Draw full radial cluster
        drawClusterVisualization({
            svg: g,
            cluster,
            centerX: x,
            centerY: y,
            innerEdges: filteredEdges,
            timeTravelClusterEdges: timeTravelEdges,
            baseRadius,
            radiusStep,
        });

        g.selectAll(`.cluster-${cluster.id}`).raise();
    });
}

const VISIBLE_EDGE_TYPES = {
    "Succesfull Time Travel": true,
    "Failed Time Travel": true,
    "World Swap": true,
    "Quantum Entanglement (Causality Break)": true
};

/**
 * Renders visible cluster-level edges, including intra-world connections and time travel edges,
 * with support for multi-character representation and directional markers.
 */
export function drawClusterEdges(
    layout: ReturnType<typeof setupLayout>,
    clusterEdges: ClusterEdge[],
    clusters: Cluster[]
): void {
    const { g } = layout;
    const clusterById = mapClustersById(clusters);

    defineArrowMarker(g);

    const visibleEdges = clusterEdges.filter((d) =>
        VISIBLE_EDGE_TYPES.hasOwnProperty(d.edge?.Type?.trim() || "")
    );

    // === Step 1: Group edges by shared event description ===
    const grouped = d3.group(visibleEdges, (e) =>
        e.edge?.Description?.trim() || `${e.source}->${e.target}`
    );

    // === Step 2: Assign grouped lanes ===
    const laneMap: Record<string, number> = {};
    let laneCounter = 0;

    for (const [, groupEdges] of grouped) {
        groupEdges.forEach((edge, index) => {
            const laneKey = `${edge.source}->${edge.target}|${edge.edge?.Character ?? index}`;
            laneMap[laneKey] = laneCounter + index;
        });
        laneCounter += groupEdges.length + 1; // leave space between groups
    }

    // === Step 3: Render edges ===
    for (const edge of visibleEdges) {
        const source = clusterById[edge.source];
        const target = clusterById[edge.target];

        if (!isClusterPositioned(source) || !isClusterPositioned(target)) continue;

        const laneKey = `${edge.source}->${edge.target}|${edge.edge?.Character ?? "none"}`;

        if (source.world === target.world) {
            renderIntraWorldEdge(g, edge, clusterById, layout, laneMap, laneKey);
        } else {
            renderCrossWorldEdge(g, edge, clusterById, layout, laneMap, laneKey);
        }
    }
}
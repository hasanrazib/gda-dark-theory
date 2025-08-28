import * as d3 from "d3";

import { AnchorUsageMap, Cluster, ClusterEdge, LayoutPositioning } from "../types/ClusterTypes";
import { getCharacterAnchor, getCharacterEventAnchor, getClosestCharacterAnchor, getDirectionalOuterAttachmentPoint, getOuterRingAttachmentPoint } from "./clusterUtils";
import { getEdgeClass, isClusterPositioned, setupLayout } from "./layoutUtils";
import { DEFAULT_COLOR_MAP } from "../config/CharacterConstants";


export const DEFAULT_LINE_WIDTH = 12;
export const MAX_CURVE_AMOUNT = 400;
const DEFAULT_FALLBACK_COLOR = "#bbb";

const FAILED_EDGE_KEYWORD = "failed";
const FAILED_EDGE_DASH_PATTERN = "4,2";

export const ARROW_ID = "arrow";
export const ARROW_MARKER_ID = `url(#${ARROW_ID})`;

const ARROW_VIEWBOX = "0 -5 10 10";
const ARROW_REF_X = 10;
const ARROW_REF_Y = 0;
const ARROW_MARKER_WIDTH = 6;
const ARROW_MARKER_HEIGHT = 6;
const ARROW_ORIENT = "auto";
const ARROW_PATH_D = "M0,-5L10,0L0,5";
const ARROW_FILL = "#333";



// === Utility Functions ===
/**
 * Extracts lowercase character names from a cluster edge.
 */
function extractCharacters(edge: ClusterEdge): string[] {
    return edge.edge?.Character?.split(",").map(c => c.trim().toLowerCase()).filter(Boolean) || [];
}

/**
 * Returns the theme color for a given character.
 */
function getCharacterColor(char: string): string {
    const matchedKey = Object.keys(DEFAULT_COLOR_MAP).find(key => char.includes(key));
    return matchedKey ? DEFAULT_COLOR_MAP[matchedKey] : DEFAULT_FALLBACK_COLOR;
}

/**
 * Retrieves the lane index for an edge, falling back to the reverse direction if needed.
 */
function getLaneIndex(edge: ClusterEdge, laneMap: Record<string, number>): number {
    const characters = extractCharacters(edge).join(",");
    const ids = [edge.source, edge.target].sort(); // normalize order
    const id = `${ids[0]}->${ids[1]}|${characters}`;

    if (!(id in laneMap)) {
        laneMap[id] = Object.keys(laneMap).length;
    }
    return laneMap[id];
}
function buildGroupedLaneMap(edges: ClusterEdge[]): Record<string, number> {
    const laneMap: Record<string, number> = {};
    let laneCounter = 0;

    const grouped = d3.group(edges, (e) => e.sourceEventId || `${e.source}->${e.target}`);

    for (const [groupKey, groupEdges] of grouped) {
        for (const edge of groupEdges) {
            const characters = extractCharacters(edge).join(",");
            const edgeKey = `${edge.source}->${edge.target}|${characters}`;
            laneMap[edgeKey] = laneCounter++;
        }
    }

    return laneMap;
}


function isTimeTravelEdge(edge: ClusterEdge): boolean {
    return (edge.edge?.Type?.toLowerCase() ?? "").includes("time travel");
}


/**
 * Determines the stroke dash pattern for an edge, based on its type.
 * Dashed lines are typically used for "failed" or special edge types.
 *
 * @param edge - The edge to evaluate.
 * @returns A dash pattern string (e.g., "4,2") or null for solid lines.
 */
function getEdgeDashStyle(edge: ClusterEdge): string | null {
    const type = edge.edge?.Type?.toLowerCase() ?? "";
    return type.includes(FAILED_EDGE_KEYWORD) ? FAILED_EDGE_DASH_PATTERN : null;
}

/**
 * Renders one or more character-colored edge paths with vertical offsets to create a stacked effect.
 *
 * @param g - The SVG group to append paths to.
 * @param basePath - The SVG path string to render (shared by all characters).
 * @param characters - Array of character names to render, each in a different color.
 * @param cssClass - Class string applied to each path.
 * @param dash - Optional stroke dash pattern.
 * @param lineWidth - Stroke width for each individual path.
 */
function renderCharacterEdgeStack(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    basePath: string,
    characters: string[],
    cssClass: string,
    dash: string | null,
    lineWidth = DEFAULT_LINE_WIDTH
): void {
    const totalHeight = lineWidth * characters.length;
    const startOffset = -totalHeight / 2 + lineWidth / 2;

    characters.forEach((char, index) => {
        const yOffset = startOffset + index * lineWidth;

        g.append("path")
            .attr("class", cssClass)
            .attr("fill", "none")
            .attr("stroke", getCharacterColor(char))
            .attr("stroke-width", lineWidth)
            .attr("stroke-dasharray", dash)
            .attr("marker-end", ARROW_MARKER_ID)
            .attr("transform", `translate(0, ${yOffset})`)
            .attr("d", basePath);
    });
}

/**
 * Appends a reusable arrow marker definition to the SVG if it doesn't already exist.
 * This marker is used to indicate direction on paths (e.g. edges in a graph).
 *
 * @param g - The root SVG group selection where the <defs> section will be added or reused.
 */
export function defineArrowMarker(g: d3.Selection<any, any, any, any>) {
    const defs = g.select("defs").empty() ? g.append("defs") : g.select("defs");

    if (defs.select(`#${ARROW_ID}`).empty()) {
        defs.append("marker")
            .attr("id", ARROW_MARKER_ID)
            .attr("viewBox", ARROW_VIEWBOX)
            .attr("refX", ARROW_REF_X)
            .attr("refY", ARROW_REF_Y)
            .attr("markerWidth", ARROW_MARKER_WIDTH)
            .attr("markerHeight", ARROW_MARKER_HEIGHT)
            .attr("orient", ARROW_ORIENT)
            .append("path")
            .attr("d", ARROW_PATH_D)
            .attr("fill", ARROW_FILL);
    }
}

/**
 * Computes a new point that lies at a given radial distance from a center point
 * in the direction of an original point.
 *
 * @param cx - X-coordinate of the center point.
 * @param cy - Y-coordinate of the center point.
 * @param x - X-coordinate of the original point.
 * @param y - Y-coordinate of the original point.
 * @param newRadius - The desired radial distance from the center.
 * @returns A 2-tuple [x, y] representing the new point extended radially from the center.
 */
export function extendRadially(
    cx: number,
    cy: number,
    x: number,
    y: number,
    newRadius: number
): [number, number] {
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    return [cx + (dx / len) * newRadius, cy + (dy / len) * newRadius];
}


// === Path Generators ===

/**
 * Computes an SVG path string for a smooth, curved intra-world edge between two clusters.
 * The path begins at the closest character-specific anchor point on the source and ends at the target,
 * using radial extension and a horizontal Bézier S-curve to avoid cluster overlaps and edge clutter.
 *
 * @param source - The source cluster.
 * @param target - The target cluster.
 * @param layout - Layout configuration with dimensions and world band offsets.
 * @param character - The character name used to determine directional anchors.
 * @param laneIndex - Vertical lane index used to stagger edges and reduce crossings.
 * @returns An SVG path string representing the curved connection.
 */
export function computeIntraWorldPath(
    source: Cluster,
    target: Cluster,
    layout: LayoutPositioning,
    character: string,
    laneIndex: number,
    anchorUsage?: AnchorUsageMap,
    sourceEventId?: string,
    targetEventId?: string
): string {
    // Outer ring anchor points
    const isRightward = target.x! > source.x!;
    const sourceDir = isRightward ? "right" : "left";
    const targetDir = isRightward ? "left" : "right";

    const [sx2, rawSy2] = getDirectionalOuterAttachmentPoint(source, sourceDir);
    const [tx2, rawTy2] = getDirectionalOuterAttachmentPoint(target, targetDir);

    const band = layout.worldBands.find(b => b.name === source.world);
    const bandOffset = layout.bandOffsets[source.world];
    const bandHeight = band ? band.proportion * layout.height : 0;

    const laneCount = 12;
    const step = bandHeight / (laneCount + 1);
    const bandTop = bandOffset;
    const bandBottom = bandOffset + bandHeight;

    // Clamp to band limits
    const sy2 = Math.max(bandTop, Math.min(rawSy2, bandBottom));
    const ty2 = Math.max(bandTop, Math.min(rawTy2, bandBottom));

    // S-curve control point
    const rawCy = bandOffset + step * (laneIndex + 1);
    const cy = Math.max(bandTop + 4, Math.min(rawCy, bandBottom - 4));
    const controlDx = Math.abs(tx2 - sx2);
    const controlOffset = Math.min(controlDx * 0.25, 100);

    // Inner routing segments
    const sourceInner = computeInnerClusterRoutingPath(source, character, sourceEventId!, target.x!, target.y!);
    const targetInner = computeInnerClusterRoutingPath(target, character, targetEventId!, source.x!, source.y!);

    // Replace "M" with "L" in target segment so it connects
    const targetInnerPath = targetInner.replace(/^M/, "L");

    return `
${sourceInner}
C${sx2 + controlOffset},${cy} ${tx2 - controlOffset},${cy} ${tx2},${ty2}
${targetInnerPath}
`;
}


/**
 * Computes an SVG path string for a cross-world edge between two clusters, using a circular wrap-around path
 * to traverse from the source to the target. Anchors are chosen based on character-specific positioning.
 *
 * @param source - The source cluster.
 * @param target - The target cluster.
 * @param edge - The edge data object, used for source/target IDs and metadata.
 * @param canvasWidth - The total width of the canvas, used to determine wrap-around behavior.
 * @param character - (Optional) Character name used to compute directional anchor points.
 * @returns An SVG path string representing a wrapped cross-world edge.
 */
export function computeCrossWorldPath(
    source: Cluster,
    target: Cluster,
    edge: ClusterEdge,
    layout: LayoutPositioning,
    laneIndex: number,
    character?: string,
    anchorUsage?: AnchorUsageMap
): string {

    const timelineY = layout.bandOffsets["Timeline"] +
        (layout.worldBands.find(b => b.name === "Timeline")?.proportion ?? 0.1) * layout.height / 2;

    const sourceDir = (source.y! > timelineY) ? "top" : "bottom";
    const targetDir = (target.y! > timelineY) ? "top" : "bottom";

    const [sx, sy] = getDirectionalOuterAttachmentPoint(source, sourceDir);
    const [tx, ty] = getDirectionalOuterAttachmentPoint(target, targetDir);

    const timelineBand = layout.worldBands.find(b => b.name === "Timeline");
    const bandY = layout.bandOffsets["Timeline"];
    const bandH = (timelineBand?.proportion ?? 0.1) * layout.height;

    const laneCount = 12;
    const laneHeight = bandH / (laneCount + 1);
    const MARGIN = 42;
    const rawTimelineY = bandY + laneHeight * (laneIndex + 1) + MARGIN * laneIndex;
    const clampedY = Math.min(bandY + bandH - 4, rawTimelineY);

    const path = d3.path();
    path.moveTo(sx, sy);
    path.lineTo(sx, clampedY);
    path.lineTo(tx, clampedY);
    path.lineTo(tx, ty);

    return path.toString();
}

// === Edge Renderers  ===

/**
 * Renders a curved, intra-world edge between two clusters, using one path per character.
 * Each character path is vertically offset to create a striped stack of lines.
 *
 * The edge curves within a horizontal lane to avoid overlaps and enhance readability.
 * Direction is indicated with an arrow marker, and failed edges are dashed.
 *
 * @param g - The D3 selection of the group element to append the path to.
 * @param edge - The cluster edge object containing source, target, and character info.
 * @param clusterById - A mapping from cluster ID to cluster object.
 * @param layout - The layout configuration object including band offsets and dimensions.
 * @param laneMap - A mapping of edge pairs to assigned horizontal lanes.
 */
export function renderIntraWorldEdge(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    edge: ClusterEdge,
    clusterById: Record<string, Cluster>,
    layout: ReturnType<typeof setupLayout>,
    laneMap: Record<string, number>,
    uniqueKey: any
): void {
    const characters = extractCharacters(edge);
    const source = clusterById[edge.source];
    const target = clusterById[edge.target];
    if (!isClusterPositioned(source) || !isClusterPositioned(target)) return;

    // Check if this is a time-travel edge
    if (isTimeTravelEdge(edge)) {
        renderTimeTravelEdge(g, edge, clusterById);
        return;
    }

    const dash = getEdgeDashStyle(edge);
    const laneIndex = getLaneIndex(edge, laneMap);
    const anchorUsage: AnchorUsageMap = {};
    if (characters.length === 0) return;
    const primaryCharacter = characters[0];
    const path = computeIntraWorldPath(
        source, target, layout, primaryCharacter, laneIndex, anchorUsage,
        edge.sourceEventId,
        edge.targetEventId
    );

    renderCharacterEdgeStack(g, path, characters, getEdgeClass(edge), dash);
}

/**
 * Renders a curved cross-world edge between two clusters using a single character-colored path.
 * The edge wraps across the canvas if needed to minimize overlaps and maintain visual clarity.
 *
 * Direction is indicated with an arrow marker, and color reflects the primary character involved.
 *
 * @param g - The D3 selection of the group element to append the path to.
 * @param edge - The cluster edge object connecting two clusters from different worlds.
 * @param clusterById - A mapping from cluster ID to cluster object.
 * @param layout - The layout configuration object, used for determining canvas width and bands.
 */
export function renderCrossWorldEdge(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    edge: ClusterEdge,
    clusterById: Record<string, Cluster>,
    layout: ReturnType<typeof setupLayout>,
    laneMap: Record<string, number>,
    uniqueKey: any
): void {
    const characters = extractCharacters(edge);
    const source = clusterById[edge.source];
    const target = clusterById[edge.target];
    if (!isClusterPositioned(source) || !isClusterPositioned(target)) return;

    const anchorUsage: AnchorUsageMap = {};
    const path = generateEdgePath(edge, clusterById, layout, laneMap, anchorUsage); // <-- laneMap used
    const dash = getEdgeDashStyle(edge);

    renderCharacterEdgeStack(g, path, characters, getEdgeClass(edge), dash);
}

/**
 * Computes the SVG path string for a given cluster edge based on whether it is intra-world or cross-world.
 * - Intra-world edges are routed with curved S-shaped paths and lane-based vertical spacing.
 * - Cross-world edges wrap around the canvas horizontally if needed.
 *
 * @param edge - The cluster edge to compute the path for.
 * @param clusterById - A mapping from cluster ID to the corresponding cluster object.
 * @param layout - The layout object containing positioning and banding information.
 * @param laneMap - A mapping of edge keys to lane indices to manage vertical spacing of parallel edges.
 * @returns An SVG path string for rendering the edge.
 */
export function generateEdgePath(
    edge: ClusterEdge,
    clusterById: Record<string, Cluster>,
    layout: ReturnType<typeof setupLayout>,
    laneMap: Record<string, number>,
    anchorUsage: AnchorUsageMap
): string {
    const source = clusterById[edge.source];
    const target = clusterById[edge.target];
    if (!isClusterPositioned(source) || !isClusterPositioned(target)) return "";

    const char = (edge.character ?? "").split(",")[0].trim().toLowerCase();

    if (source.world === target.world) {
        const laneIndex = getLaneIndex(edge, laneMap);

        return computeIntraWorldPath(source, target, layout, char, laneIndex, anchorUsage);
    } else {
        const laneIndex = getLaneIndex(edge, laneMap);
        return computeCrossWorldPath(source, target, edge, layout, laneIndex, char, anchorUsage);
    }
}

/**
 * Renders a time-travel edge between two clusters using a directional curved path.
 * The curve bends upward if the target is in the future, and downward if in the past.
 * Uses unique character-based anchor points and ensures no anchor reuse via an internal map.
 *
 * @param g - The D3 selection of the parent SVG group element to append the path to.
 * @param edge - The cluster edge representing the time-travel connection.
 * @param clusterById - A mapping from cluster ID to the corresponding cluster object.
 */
export function renderTimeTravelEdge(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    edge: ClusterEdge,
    clusterById: Record<string, Cluster>
): void {
    const source = clusterById[edge.source];
    const target = clusterById[edge.target];

    if (!isClusterPositioned(source) || !isClusterPositioned(target)) return;

    const characters = extractCharacters(edge);
    const dash = getEdgeDashStyle(edge);


    const isToFuture = (target.startDate ?? 0) > (source.startDate ?? 0);
    const sourceDir = isToFuture ? "right" : "left";
    const targetDir = isToFuture ? "left" : "right";

    const [sx, sy] = getDirectionalOuterAttachmentPoint(source, sourceDir);
    const [tx, ty] = getDirectionalOuterAttachmentPoint(target, targetDir);

    const curveAmount = MAX_CURVE_AMOUNT;

    const mx = (sx + tx) / 2;
    const my = (sy + ty) / 2 + (isToFuture ? -curveAmount : curveAmount);

    const path = `M${sx},${sy} Q${mx},${my} ${tx},${ty}`;

    renderCharacterEdgeStack(
        g,
        path,
        characters,
        `cluster-edge time-travel ${isToFuture ? "to-future" : "to-past"}`,
        dash
    );
}



/**
 * Renders a multi-character edge as stacked colored stripes along a single base path.
 * Each character gets its own stroke line, slightly offset vertically to create a striped effect.
 *
 * @param g - The D3 selection of the parent SVG group element to append the edge paths to.
 * @param edge - The cluster edge containing character and type metadata.
 * @param clusterById - A mapping from cluster ID to the corresponding cluster object.
 * @param layout - Layout configuration used to compute edge paths.
 * @param laneMap - A mapping of edge directions to lane indices for spacing in intra-world edges.
 */
export function renderMultiCharacterEdge(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    edge: ClusterEdge,
    clusterById: Record<string, Cluster>,
    layout: ReturnType<typeof setupLayout>,
    laneMap: Record<string, number>
): void {
    const characters = extractCharacters(edge);
    const anchorUsage: AnchorUsageMap = {};
    const basePath = generateEdgePath(edge, clusterById, layout, laneMap, anchorUsage);
    if (!basePath) return;

    const dash = getEdgeDashStyle(edge);
    renderCharacterEdgeStack(g, basePath, characters, getEdgeClass(edge), dash);
}


/**
 * Computes an SVG path string from a specific event's character segment to the outer anchor.
 * - Step 1: Get event anchor
 * - Step 2: Extend radially to outer ring
 * - Step 3: Draw line to outer ring anchor
 */
export function computeInnerClusterRoutingPath(
    cluster: Cluster,
    character: string,
    eventId: string,
    targetX: number,
    targetY: number
): string {
    const [ix, iy] = getCharacterEventAnchor(cluster, character, eventId);
    const [ox, oy] = getOuterRingAttachmentPoint(cluster, character, targetX, targetY);

    return `M${ix},${iy} L${ox},${oy}`;
}


export function drawRoutingPath(
    svg: d3.Selection<SVGGElement, unknown, null, undefined>,
    from: [number, number],
    to: [number, number],
    color: string = "#3fa9f5"
) {
    const [x1, y1] = from;
    const [x2, y2] = to;

    // Control point (center of cluster)
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;

    svg.append("path")
        .attr("d", `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`)
        .attr("stroke", color)
        .attr("fill", "none")
        .attr("stroke-opacity", 0.8)
        .attr("stroke-width", 1.5)
        .lower();
}
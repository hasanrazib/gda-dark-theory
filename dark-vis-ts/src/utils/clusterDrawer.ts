import * as d3 from "d3";
import { Cluster } from "../types/ClusterTypes";
import {
    CHARACTER_LIST,
    CharacterColorMap,
    DEFAULT_COLOR_MAP,
} from "../config/CharacterConstants";
import { EdgeData } from "src/types/EdgeData";
import { drawRoutingPath } from "./pathUtils";

interface ClusterRenderOptions {
    svg: d3.Selection<SVGGElement, unknown, null, undefined>;
    cluster: Cluster;
    centerX: number;
    centerY: number;
    innerEdges: EdgeData[];
    timeTravelClusterEdges?: EdgeData[]; // @KHO
    radiusStep?: number;
    baseRadius?: number;
    characterColorMap?: CharacterColorMap;
}

function drawRadialTick(
    svg: d3.Selection<SVGSVGElement | SVGGElement, unknown, null, undefined>,
    centerX: number,
    centerY: number,
    radius: number,
    angle: number,
    length: number,
    color: string,
    width: number = length,
    epsilon: number = 0.008
) {
    const arcGen = d3.arc<d3.DefaultArcObject>();

    const tickData = {
        innerRadius: radius - length / 2,
        outerRadius: radius + length / 2,
        startAngle: angle - epsilon,
        endAngle: angle + epsilon,
    };

    const path = arcGen(tickData);

    if (path) {
        svg.append("path")
            .attr("d", path)
            .attr("transform", `translate(${centerX},${centerY})`)
            .attr("stroke", color)
            .attr("stroke-width", width)
            .attr("fill", color)
            .attr("stroke-linecap", "round");
    }
}

export function drawClusterVisualization({
    svg,
    cluster,
    centerX,
    centerY,
    innerEdges,
    timeTravelClusterEdges,
    radiusStep = 20,
    baseRadius = 40,
    characterColorMap = DEFAULT_COLOR_MAP,
}: ClusterRenderOptions): void {
    // CHARACTER OCCURANCES
    const characterCounts = new Map<string, number>();
    cluster.events.forEach((event) => {
        event.Characters?.split(",").forEach((character) => {
            const trimmedCharacter = character.trim();
            if (CHARACTER_LIST.includes(trimmedCharacter)) {
                characterCounts.set(
                    trimmedCharacter,
                    (characterCounts.get(trimmedCharacter) || 0) + 1
                );
            }
        });
    });

    console.log("character counts", characterCounts);

    // Sort characters by their occurrence count in descending order
    const characters = Array.from(characterCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map((entry) => entry[0]);

    const angleStep = (2 * Math.PI) / cluster.events.length;
    const eventRadius = baseRadius - 0.5 * radiusStep;

    const arcGenerator = d3
        .arc<d3.DefaultArcObject>()
        .startAngle(0)
        .endAngle(2 * Math.PI);

    // Character lanes (filled arcs)
    characters.forEach((char, i) => {
        const arcPath = arcGenerator({
            innerRadius: baseRadius + i * radiusStep,
            outerRadius: baseRadius + (i + 1) * radiusStep,
            startAngle: 0,
            endAngle: 2 * Math.PI,
        });

        if (arcPath) {
            svg.append("path")
                .attr("d", arcPath)
                .attr("transform", `translate(${centerX},${centerY})`)
                .attr("fill", characterColorMap[char])
                .attr("stroke", "#000")
                .attr("stroke-width", 0.3);
        }
    });

    // EVENT EDGE RELATION
    // Step 1: Map event IDs to index and position
    const eventPositions = new Map<number, [number, number]>();
    const eventIndex = new Map<number, number>();

    cluster.events.forEach((event, i) => {
        const angle = i * angleStep - Math.PI / 2; // top-centered
        const x = centerX + eventRadius * Math.cos(angle);
        const y = centerY + eventRadius * Math.sin(angle);
        eventPositions.set(+event.ID, [x, y]);
        eventIndex.set(+event.ID, i);
    });

    // Step 2: Draw only spread-out "Succesfull Time Travel" edges
    if (innerEdges) {
        innerEdges.forEach((edge) => {
            const sourceID = +edge.Source;
            const targetID = +edge.Target;

            const iA = eventIndex.get(sourceID);
            const iB = eventIndex.get(targetID);

            if (iA === undefined || iB === undefined) return;

            const total = cluster.events.length;
            const circularGap = (iB - iA + total) % total;

            if (circularGap > 3) {
                const [x1, y1] = eventPositions.get(sourceID)!;
                const [x2, y2] = eventPositions.get(targetID)!;

                svg.append("path")
                    .attr(
                        "d",
                        `M${x1},${y1} Q${centerX},${centerY} ${x2},${y2}`
                    )
                    .attr("stroke", "#3fa9f5")
                    .attr("fill", "none")
                    .attr("stroke-opacity", 0.4)
                    .attr("stroke-width", 1.5)
                    .attr("stroke-dasharray", "4 2");
            }
        });
    }

    // =============

    // Striped backgrounds to enhance readability
    cluster.events.forEach((_, i) => {
        if (i % 2 === 1) {
            const centerAngle = i * angleStep;

            const arcData: d3.DefaultArcObject = {
                innerRadius: baseRadius,
                outerRadius: baseRadius + characters.length * radiusStep,
                startAngle: centerAngle - angleStep / 2,
                endAngle: centerAngle + angleStep / 2,
            };

            const stripe = d3.arc<d3.DefaultArcObject>()(arcData);
            if (stripe) {
                svg.append("path")
                    .attr("d", stripe)
                    .attr("transform", `translate(${centerX},${centerY})`)
                    .attr("fill", "#000")
                    .attr("opacity", 0.06);
            }
        }
    });

    // Events + character ticks
    cluster.events.forEach((event, i) => {
        // The tick angle
        const angle = i * angleStep;
        const eventRadius = (baseRadius - radiusStep + baseRadius) / 2;

        // Determine color for the event tick
        let tickColor = "#aaa";
        if (event.Death) tickColor = "red";
        else if (event.ImportantTrigger) tickColor = "#40e0d0";
        if (i === 0) tickColor = "#eee"; // Override for first event

        // Draw main event tick
        drawRadialTick(
            svg,
            centerX,
            centerY,
            eventRadius,
            angle,
            i === 0 ? 10 : 6,
            tickColor,
            4
        );

        // Draw character ticks
        characters.forEach((char, j) => {
            if (event.Characters?.includes(char)) {
                const charRadius = baseRadius + j * radiusStep + radiusStep / 2;
                drawRadialTick(
                    svg,
                    centerX,
                    centerY,
                    charRadius,
                    angle,
                    6,
                    "#333",
                    4
                );
            }
        });

    });

    // per character ring anchors
    cluster.characterAnchors = {};

    // === Generate character ring radius map ===
    cluster.characterRingMap = {};
    characters.forEach((char, i) => {
        cluster.characterRingMap![char] =
            baseRadius + i * radiusStep + radiusStep / 2;
    });

    const anchorAngles = {
        top: -Math.PI / 2,
        topRight: -Math.PI / 4,
        right: 0,
        bottomRight: Math.PI / 4,
        bottom: Math.PI / 2,
        bottomLeft: (3 * Math.PI) / 4,
        left: Math.PI,
        topLeft: -(3 * Math.PI) / 4,
    };

    characters.forEach((char) => {
        const r = cluster.characterRingMap?.[char];
        if (r == null) return;

        cluster.characterAnchors![char] = {};
        for (const [label, angle] of Object.entries(anchorAngles)) {
            const x = centerX + Math.cos(angle) * r;
            const y = centerY + Math.sin(angle) * r;
            cluster.characterAnchors![char][label] = [x, y];
        }
    });


    // ============================= TODO @ KHO
    // Define a lane-style arc for time travel (like character lanes)
    const timeTravelLaneIndex = characters.length; // comes after last character
    const timeTravelLaneColor = "#3fa9f5"; // Or use a themed color if needed

    const timeTravelArcPath = arcGenerator({
        innerRadius: baseRadius + timeTravelLaneIndex * radiusStep,
        outerRadius: baseRadius + (timeTravelLaneIndex + 1) * radiusStep,
        startAngle: 0,
        endAngle: 2 * Math.PI,
    });

    if (timeTravelArcPath) {
        svg.append("path")
            .attr("d", timeTravelArcPath)
            .attr("transform", `translate(${centerX},${centerY})`)
            .attr("fill", timeTravelLaneColor)
            .attr("fill-opacity", 0.25)
            .attr("stroke", "#000")
            .attr("stroke-width", 0.3);
    }

    const timeTravelRingRadius =
        baseRadius + timeTravelLaneIndex * radiusStep + radiusStep / 2;

    // === Extract all time travel event IDs for this cluster
    const timeTravelEventIds = new Set<number>();
    if (timeTravelClusterEdges) {
        timeTravelClusterEdges.forEach((edge) => {
            if (edge.Type?.toLowerCase().includes("time travel")) {
                if (edge.SourceCluster === cluster.id && edge.SourceEventId)
                    timeTravelEventIds.add(+edge.SourceEventId);
                if (edge.TargetCluster === cluster.id && edge.TargetEventId)
                    timeTravelEventIds.add(+edge.TargetEventId);
            }
        });
    }

    // === Compute radial tick positions for time travel events
    const timeTravelTickPositions = new Map<number, [number, number]>();
    const timeTravelEventIdToIndex = new Map<number, number>();

    cluster.events.forEach((event, i) => {
        if (timeTravelEventIds.has(+event.ID)) {
            const angle = i * angleStep - Math.PI / 2;
            const x = centerX + timeTravelRingRadius * Math.cos(angle);
            const y = centerY + timeTravelRingRadius * Math.sin(angle);
            timeTravelTickPositions.set(+event.ID, [x, y]);
            timeTravelEventIdToIndex.set(+event.ID, i); // also useful later
        }
    });

    if (timeTravelClusterEdges) {
        timeTravelClusterEdges.forEach((edge) => {
            const sourceID = +edge.SourceEventId!;
            const targetID = +edge.TargetEventId!;
            const isSource = edge.SourceCluster === cluster.id;

            const tickID = isSource ? sourceID : targetID;
            const anchorClusterID = isSource ? edge.TargetCluster : edge.SourceCluster;
            const anchorEventID = isSource ? targetID : sourceID;

            // Only render if this tick belongs to the current cluster
            if (timeTravelTickPositions.has(tickID)) {
                const from = timeTravelTickPositions.get(tickID)!;

                // Determine anchor position (character ring) for target/source
                const char = edge.Character?.split(",")[0]?.toLowerCase().trim();
                const anchorMap = cluster.characterAnchors?.[char];
                const to = anchorMap?.["right"] ?? [centerX, centerY]; // fallback if missing

                // Draw tick again
                drawRadialTick(svg, centerX, centerY, timeTravelRingRadius + 1,
                    (timeTravelEventIdToIndex.get(tickID) ?? 0) * angleStep - Math.PI / 2,
                    10, "#fff", 4
                );

                // Now draw routing line
                drawRoutingPath(svg, from, to, "#fff");
            }
        });
    }

    // Time-travel routing from tick to inner anchor
    if (timeTravelClusterEdges) {
        timeTravelClusterEdges.forEach((edge) => {
            const isSource = edge.SourceCluster === cluster.id;
            const eventId = isSource ? edge.SourceEventId : edge.TargetEventId;
            const character = edge.Character?.trim();
            const direction = isSource ? "right" : "left";

            if (!eventId || !character) return;
            if (!timeTravelEventIdToIndex.has(+eventId)) return;

            const index = timeTravelEventIdToIndex.get(+eventId)!;
            const angle = index * angleStep - Math.PI / 2;

            const startX = centerX + timeTravelRingRadius * Math.cos(angle);
            const startY = centerY + timeTravelRingRadius * Math.sin(angle);

            const anchor =
                cluster.characterAnchors?.[character]?.[direction];

            if (!anchor) return;

            const [anchorX, anchorY] = anchor;

            // Optional: midpoint control point
            const midX = (startX + anchorX) / 2;
            const midY = (startY + anchorY) / 2;

            // Draw curved route
            svg.append("path")
                .attr("d", `M${startX},${startY} Q${midX},${midY} ${anchorX},${anchorY}`)
                .attr("stroke", "#fff")
                .attr("fill", "none")
                .attr("stroke-width", 1.5)
                .attr("stroke-opacity", 0.8)
                .attr("stroke-dasharray", "3 2");
        });
    }

    cluster.totalRadius = timeTravelRingRadius + radiusStep * 0.5;

}

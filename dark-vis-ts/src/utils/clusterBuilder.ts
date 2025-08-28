import { EventData } from "../types/EventData";
import { EdgeData } from "../types/EdgeData";
import { Cluster, ClusterEdge, LayoutPositioning } from "../types/ClusterTypes";

// Cluster events using their preassigned ClusterID
export function clusterBuilder(events: EventData[]): Cluster[] {
    const clustersById = new Map<number, EventData[]>();

    for (const event of events) {
        const clusterID = event.ClusterID;

        if (!clustersById.has(clusterID)) {
            clustersById.set(clusterID, []);
        }

        clustersById.get(clusterID)!.push(event);
    }

    const clusters: Cluster[] = [];

    for (const [clusterID, clusterEvents] of clustersById.entries()) {
        // Sort events by date for consistency
        const sorted = clusterEvents.sort(
            (a, b) => a.Date.getTime() - b.Date.getTime()
        );

        const startDate = sorted[0].Date;
        const endDate = sorted[sorted.length - 1].Date;

        // Derive world and era label from one of the events (they should match)
        const world = sorted[0].World;
        const era = sorted[0].ClusterID; // Can be mapped to year/label if needed

        clusters.push({
            id: clusterID.toString(), // use cluster ID as string
            world,
            era,
            events: sorted,
            startDate,
            endDate,
            totalRadius: 0
        });
    }

    return clusters;
}


export function computeClusterLinks(
    clusters: Cluster[],
    edges: EdgeData[]
): ClusterEdge[] {
    const clusterByEventId = new Map<string, string>();
    const worldByClusterId = new Map<string, string>();

    for (const cluster of clusters) {
        worldByClusterId.set(cluster.id, cluster.world);

        for (const event of cluster.events) {
            clusterByEventId.set(event.ID, cluster.id);
        }
    }

    const rawEdges = edges.map((edge): ClusterEdge | null => {
        const sourceCluster = clusterByEventId.get(edge.Source);
        const targetCluster = clusterByEventId.get(edge.Target);

        if (!sourceCluster || !targetCluster || sourceCluster === targetCluster) {
            return null;
        }

        const sourceWorld = worldByClusterId.get(sourceCluster);
        const targetWorld = worldByClusterId.get(targetCluster);

        return {
            source: sourceCluster,
            target: targetCluster,
            sourceEventId: edge.Source,
            targetEventId: edge.Target,
            character: edge.Character,
            crossWorld: sourceWorld !== targetWorld,
            edge
        };
    });

    return rawEdges.filter((e): e is ClusterEdge => e !== null);
}

export function computeClusterPositions(
    clusters: Cluster[],
    layout: LayoutPositioning
): { [id: string]: { x: number; y: number; size: number } } {
    const positions: { [id: string]: { x: number; y: number; size: number } } =
        {};

    for (const cluster of clusters) {
        const xs = cluster.events.map((e) => layout.xScale(e.Date));
        const ys = cluster.events.map((e) => layout.yTarget(e.World));

        const avg = (arr: number[]) =>
            arr.length > 0
                ? arr.reduce((sum, val) => sum + val, 0) / arr.length
                : 0;

        // set cluster position
        cluster.x = avg(xs);
        cluster.y = avg(ys);

        // set size of cluster based on event count
        cluster.size = cluster.events.length;
    }

    return positions;
}

export function computeEdgeAnchors(cluster: { x: number; y: number; size: number, radius: number }): {
    top: [number, number];
    right: [number, number];
    bottom: [number, number];
    left: [number, number];
} {
    const { x, y, radius } = cluster;

    return {
        top: [x, y - radius],
        right: [x + radius, y],
        bottom: [x, y + radius],
        left: [x - radius, y],
    };
}

export function drawDefaultEdgePath(
    source: { x: number; y: number },
    target: { x: number; y: number }
): string {
    const mx = (source.x + target.x) / 2;
    const my = (source.y + target.y) / 2 - 50;
    return `M${source.x},${source.y} Q${mx},${my} ${target.x},${target.y}`;
}

export function drawClusterEdgePath(
    edge: ClusterEdge,
    source: { x: number; y: number },
    target: { x: number; y: number }
): string {
    const dx = Math.abs(target.x - source.x);
    const mx = (source.x + target.x) / 2;
    let my = (source.y + target.y) / 2;

    if (edge.source.startsWith("Jonas")) {
        my -= 80 + dx * 0.1;
    } else if (edge.source.startsWith("Martha")) {
        my += 80 + dx * 0.1;
    }

    return `M${source.x},${source.y} Q${mx},${my} ${target.x},${target.y}`;
}


export function logSpecialEdgeTypes(clusterEdges: ClusterEdge[]): void {
    console.log("🔍 Special Inter-Cluster Edges Breakdown:");

    const isSpecial = (type: string) =>
        type.toLowerCase().includes("time travel") ||
        type.toLowerCase().includes("world swap");

    clusterEdges.forEach((edge) => {
        const edgeData = edge.edge;
        if (!edgeData) return; // skip if edge is undefined

        const { ID, Type, Character, Description, Source, Target } = edgeData;

        if (!isSpecial(Type)) return;

        const characters = Character.split(",").map(c => c.trim());
        if (characters.length > 1) {
            console.warn(`⚠️ Edge ${ID} has MULTIPLE characters:`, characters);
        }

        console.log(`🧭 Edge ${ID} (${Type})`);
        console.log(`   ↪ ${Source} → ${Target}`);
        console.log(`   👤 Character(s): ${characters.join(", ")}`);
        console.log(`   📘 Description: ${Description ?? "—"}`);
    });
}
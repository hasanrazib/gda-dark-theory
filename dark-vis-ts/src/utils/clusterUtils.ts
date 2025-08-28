import { Cluster, AnchorUsageMap } from "../types/ClusterTypes";
import { extendRadially } from "./pathUtils";

/**
 * Computes the anchor point for an edge starting from a given cluster.
 * Uses directionality if specified, otherwise chooses based on relative position.
 */
export function getEdgeAnchor(
  from: Cluster,
  to: Cluster,
  forceDirectional = false
): [number, number] {
  if (!from.anchors) return [from.x!, from.y!];

  if (forceDirectional) {
    const isJonas = from.world.toLowerCase().includes("jonas");
    return isJonas ? from.anchors.bottom : from.anchors.top;
  }

  const dx = to.x! - from.x!;
  const dy = to.y! - from.y!;
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? from.anchors.right : from.anchors.left;
  } else {
    return dy > 0 ? from.anchors.bottom : from.anchors.top;
  }
}

/**
 * Computes a character-specific edge anchor on a cluster's ring.
 */
export function getCharacterAnchor(cluster: Cluster, _other: Cluster, character: string): [number, number] {
  return (
    cluster.characterAnchors?.[character]?.top ||
    [cluster.x ?? 0, cluster.y ?? 0] // fallback
  );
}

/**
 * Returns the anchor point on the character ring that is closest to the target position.
 */
export function getClosestCharacterAnchor(
  cluster: Cluster,
  character: string,
  targetX: number,
  targetY: number,
  anchorUsage?: AnchorUsageMap
): [number, number] {
  const anchors = cluster.characterAnchors?.[character];
  if (!anchors) {
    console.warn(`No character anchors for "${character}" in cluster ${cluster.id}`);
    return [cluster.x ?? 0, cluster.y ?? 0];
  }

  const used = anchorUsage?.[cluster.id] ?? new Set<string>();
  let minDist = Infinity;
  let bestLabel: string | null = null;
  let best: [number, number] = [cluster.x ?? 0, cluster.y ?? 0];

  for (const [label, [ax, ay]] of Object.entries(anchors)) {
    if (used.has(label)) continue;

    const dx = targetX - ax;
    const dy = targetY - ay;
    const dist = dx * dx + dy * dy;

    if (dist < minDist) {
      minDist = dist;
      best = [ax, ay];
      bestLabel = label;
    }
  }

  // Fallback: reuse if none available
  if (!bestLabel) {
    for (const [label, [ax, ay]] of Object.entries(anchors)) {
      const dx = targetX - ax;
      const dy = targetY - ay;
      const dist = dx * dx + dy * dy;
      if (dist < minDist) {
        minDist = dist;
        best = [ax, ay];
        bestLabel = label;
      }
    }
  }

  if (bestLabel) {
    anchorUsage ??= {};
    anchorUsage[cluster.id] ??= new Set();
    anchorUsage[cluster.id].add(bestLabel);
  }

  return best;
}


export function getOuterRingAttachmentPoint(
  cluster: Cluster,
  character: string,
  targetX: number,
  targetY: number,
  anchorUsage?: AnchorUsageMap
): [number, number] {
  const [ax, ay] = getClosestCharacterAnchor(cluster, character, targetX, targetY, anchorUsage);
  const outerRadius = cluster.totalRadius ?? cluster.radius ?? 0;
  const padding = 8;
  return extendRadially(cluster.x!, cluster.y!, ax, ay, outerRadius + padding);
}

export function getCharacterEventAnchor(
  cluster: Cluster,
  character: string,
  eventId: string
): [number, number] {
  if (!cluster.characterRingMap) {
    console.warn("Cluster missing character ring map.");
    return [cluster.x ?? 0, cluster.y ?? 0];
  }

  const radius = cluster.characterRingMap[character];
  if (radius == null) {
    console.warn(`Character "${character}" not found on cluster ring.`);
    return [cluster.x ?? 0, cluster.y ?? 0];
  }

  const eventIndex = cluster.events.findIndex(e => e.ID === eventId);
  if (eventIndex === -1 || !cluster.events.length) {
    console.warn(`Event ${eventId} not found in cluster.`);
    return [cluster.x ?? 0, cluster.y ?? 0];
  }

  const angle = (eventIndex / cluster.events.length) * 2 * Math.PI - Math.PI / 2;

  const cx = cluster.x ?? 0;
  const cy = cluster.y ?? 0;

  const x = cx + Math.cos(angle) * radius;
  const y = cy + Math.sin(angle) * radius;

  return [x, y];
}


/**
 * Computes a point on the outer edge of a cluster's visual ring in a fixed direction.
 * Does NOT use character-specific anchors — works purely from cluster center.
 */
export function getDirectionalOuterAttachmentPoint(
  cluster: Cluster,
  direction: "top" | "bottom" | "left" | "right"
): [number, number] {
  const cx = cluster.x ?? 0;
  const cy = cluster.y ?? 0;
  const radius = (cluster.totalRadius ?? cluster.radius ?? 0) + 8;

  switch (direction) {
    case "top": return [cx, cy - radius];
    case "bottom": return [cx, cy + radius];
    case "left": return [cx - radius, cy];
    case "right": return [cx + radius, cy];
  }
}

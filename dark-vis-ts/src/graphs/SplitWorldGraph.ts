import * as d3 from "d3";
import { EventData } from "../types/EventData";
import { EdgeData } from "../types/EdgeData";
import { GraphImplementation } from "../types/GraphImplementation";
import { SimulationNode, SimulationLink } from "../types/SimulationTypes";

import "../styles/SplitWorldGraph.css";

// TODO set to false
const DEBUG = false;

export const SplitWorldGraph: GraphImplementation = {
    render(
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        events: EventData[],
        edges: EdgeData[]
    ): void {
        svg.selectAll("*").remove();

        const layout = setupLayout(svg, events);
        const nodes = prepareNodes(events, layout);
        const links = prepareLinks(edges, nodes);

        runSimulation(nodes, links, layout);

        drawEdges(layout.g, links);
        console.log("Links to render:", links.length); // TODO remove
        drawNodes(layout.g, nodes, layout.color);
        drawLabels(layout.g, layout);

        if (DEBUG) drawDebug(layout.g, nodes);
    }
};

// helper functions

function setupLayout(
    svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
    events: EventData[]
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
    worldBands: { name: string; proportion: number }[];
} {
    const margin = { top: 40, right: 30, bottom: 40, left: 120 };
    const paddingX = 40;

    const width = parseInt(svg.attr("width")) - margin.left - margin.right;
    const height = parseInt(svg.attr("height")) - margin.top - margin.bottom;

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // set up bands for different worlds
    const worldBands = [
        { name: "Origin(End)", proportion: 0.1 },
        { name: "Jonas", proportion: 0.25 },
        { name: "Timeline", proportion: 0.05 },
        { name: "Martha", proportion: 0.25 },
        { name: "Origin", proportion: 0.1 }
    ];
    const worlds = worldBands.map(w => w.name);

    const bandOffsets: Record<string, number> = {};
    let accHeight = 0;
    for (const band of worldBands) {
        bandOffsets[band.name] = accHeight;
        accHeight += band.proportion * height;
    }

    const color = d3.scaleOrdinal(d3.schemeCategory10).domain(worlds);

    const xScale = d3.scaleTime()
        .domain(d3.extent(events, (d: EventData) => d.Date) as [Date, Date])
        .range([paddingX, width - paddingX]); // add padding

    const yTarget = (world: string): number => {
        const offset = bandOffsets[world] ?? 0;
        const band = worldBands.find(w => w.name === world);
        const bandHeight = band ? band.proportion * height : 0;
        return offset + bandHeight / 2;
    };

    return { g, margin, paddingX, width, height, xScale, yTarget, worlds, color, bandOffsets, worldBands };
}

function prepareNodes(
    events: EventData[],
    layout: ReturnType<typeof setupLayout>
): SimulationNode[] {
    return events.map((d: EventData): SimulationNode => ({
        ...d,
        x: layout.xScale(d.Date),
        y: layout.yTarget(d.World)
    }));
}

function prepareLinks(
    edges: EdgeData[],
    nodes: SimulationNode[]
): SimulationLink[] {
    const nodeById = new Map(nodes.map(n => [n.ID, n]));

    return edges
        .filter(e => nodeById.has(e.Source) && nodeById.has(e.Target))
        .map(e => {
            const sourceNode = nodeById.get(e.Source)!;
            const targetNode = nodeById.get(e.Target)!;

            return {
                source: sourceNode,
                target: targetNode,
                crossWorld: sourceNode.World !== targetNode.World // mark as cross-world node
            } as SimulationLink & { crossWorld: boolean };
        });
}

// stress-based layout
function runSimulation(
    nodes: SimulationNode[],
    links: SimulationLink[],
    layout: ReturnType<typeof setupLayout>
): void {
    const simulation = d3.forceSimulation<SimulationNode>(nodes)
        .force("x", d3.forceX((d: SimulationNode) => layout.xScale(d.Date)).strength(1))
        .force("y", d3.forceY((d: SimulationNode) => layout.yTarget(d.World)).strength(0.4))
        .force("collide", d3.forceCollide(10))
        .force(
            "link",
            d3
                .forceLink<SimulationNode, SimulationLink>(links)
                .id((d: SimulationNode) => d.ID)
                .strength(0.1)
        )
        .stop();

    for (let i = 0; i < 300; i++) simulation.tick();
}

// curved edges based on quadratratic bezier
function drawEdges(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    links: SimulationLink[]
): void {
    g.selectAll("path.edge")
        .data(links)
        .enter()
        .append("path")
        .attr("class", d => d.crossWorld ? "edge cross-world" : "edge") // different styling for cross-world edge
        .attr("d", d => {
            const sx = (d.source as SimulationNode).x!;
            const sy = (d.source as SimulationNode).y!;
            const tx = (d.target as SimulationNode).x!;
            const ty = (d.target as SimulationNode).y!;
            const cx = (sx + tx) / 2;
            const cy = (sy + ty) / 2 - 30;
            return `M${sx},${sy} Q${cx},${cy} ${tx},${ty}`;
        })
        .lower(); // ensure it's drawn behind nodes
}

function drawNodes(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    nodes: SimulationNode[],
    color: d3.ScaleOrdinal<string, string>
): void {
    g.selectAll("circle.node")
        .data(nodes)
        .enter()
        .append("circle")
        .attr("class", "node")
        .attr("cx", d => isNaN(d.x!) ? 1000 : d.x!)
        .attr("cy", d => isNaN(d.y!) ? 500 : d.y!)
        .attr("r", 6)
        .attr("data-world", d => d.World);
}

function drawLabels(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    layout: ReturnType<typeof setupLayout>
): void {
    const { height, width, xScale, yTarget, margin, paddingX, worldBands, bandOffsets } = layout;

    // draw bands for different worlds
    g.selectAll(".band-bg")
        .data(worldBands)
        .enter()
        .append("rect")
        .attr("class", "band-bg")
        .attr("x", -50) // extend in left direction
        .attr("y", d => bandOffsets[d.name]) // exact vertical start based on band proportions
        .attr("width", width + 150) // extend in right direction
        .attr("height", d => d.proportion * height) // dynamic height
        .lower(); // send to background

    // draw timeline in the middle
    g.append("line")
        .attr("class", "timeline-line")
        .attr("x1", paddingX)
        .attr("x2", width - paddingX)
        .attr("y1", yTarget("Timeline"))
        .attr("y2", yTarget("Timeline"));

    // years to display
    const [startDate, endDate] = xScale.domain();
    const anchorYears = [1953, 1986, 2019]; // main 33-year anchors

    // extend with actual bounds
    const firstYear = startDate.getFullYear();
    const lastYear = endDate.getFullYear();
    const extendedYears = [firstYear, ...anchorYears];

    // optionally add a future 33-year mark if beyond last event
    const postAnchor = anchorYears[anchorYears.length - 1] + 33;
    if (postAnchor < lastYear) extendedYears.push(postAnchor);
    if (!extendedYears.includes(lastYear)) extendedYears.push(lastYear);

    // sort and convert to Date objects
    const years = Array.from(new Set(extendedYears)).sort().map(y => new Date(y, 0, 1));

    g.selectAll(".timeline-tick")
        .data(years)
        .enter()
        .append("line")
        .attr("class", "timeline-tick")
        .attr("x1", d => xScale(d))
        .attr("x2", d => xScale(d))
        .attr("y1", yTarget("Timeline") - 6)
        .attr("y2", yTarget("Timeline") + 6);

    // only display year
    const formatYear = d3.timeFormat("%Y");

    g.selectAll(".timeline-label")
        .data(years)
        .enter()
        .append("text")
        .attr("class", "timeline-label")
        .attr("x", d => xScale(d))
        .attr("y", yTarget("Timeline") + 16)
        .attr("text-anchor", "middle")
        .text(d => formatYear(d));

    // draw labels for different worlds
    g.selectAll(".world-label")
        .data(worldBands)
        .enter()
        .append("text")
        .attr("class", "world-label")
        .attr("x", -margin.left + 10)
        .attr("y", d => yTarget(d.name))
        .attr("dy", "0.35em")
        .text(d => d.name)
        .style("fill", "#fff")
        .style("font-size", "14px");
}

function drawDebug(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    nodes: SimulationNode[]
): void {
    g.append("circle")
        .attr("cx", 100)
        .attr("cy", 100)
        .attr("r", 10)
        .attr("fill", "red");

    console.log("First 5 node positions:", nodes.slice(0, 5).map(n => [n.ID, n.x, n.y]));
}

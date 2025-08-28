import "./styles/style.css";
import { loadEventData } from "./utils/loadEventData";
import { loadEdgeData } from "./utils/loadEdgeData";
import { drawGraph } from "./drawGraph";

import { SplitWorldGraph } from "./graphs/SplitWorldGraph";
import { TimelineOfEventsByWorld } from "./graphs/TimelineOfEventsByWorld";
import { MetaCluster } from "./graphs/MetaCluster";

import { EventData } from "./types/EventData";
import { EdgeData } from "./types/EdgeData";
import { GraphImplementation } from "./types/GraphImplementation";
import { OneClusterGraph } from "./graphs/OneCluster";

import { CANVAS_WIDTH, CANVAS_HEIGHT } from "./config/CanvasConstants";
import { LegendCluster } from "./graphs/LegendCluster";

// Define mapping of dropdown values to chart implementations
const implementations: Record<string, GraphImplementation> = {
    split: SplitWorldGraph,
    timeline: TimelineOfEventsByWorld,
    oneCluster: OneClusterGraph,
    legendCluster: LegendCluster,
    cluster: MetaCluster,
};

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <svg id="timeline" preserveAspectRatio="xMinYMin meet"></svg>
`;


let currentEvents: EventData[] = [];
let currentEdges: EdgeData[] = [];

Promise.all([
    loadEventData("/Cleaned_Events.csv"),
    loadEdgeData("/Cleaned_Edges.csv"),
])
    .then(([events, edges]) => {
        currentEvents = events;
        currentEdges = edges;

        const layoutSelector = document.getElementById(
            "layout-selector"
        ) as HTMLSelectElement;
        const resolutionSelector = document.getElementById(
            "resolution-selector"
        ) as HTMLSelectElement;
        const svg_el = document.getElementById("timeline");

        if (svg_el instanceof SVGSVGElement) {
            const svg = svg_el as SVGSVGElement;

            // Hardcoded ultra-wide dimensions
            const width = 12288;
            const height = 1200;
            const padding = 64;

            svg.setAttribute("width", width.toString());
            svg.setAttribute("height", height.toString());
            svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
            const selectedImpl = implementations["cluster"]; // hardcoded layout

            drawGraph(currentEvents, currentEdges, "#timeline", selectedImpl);
            requestAnimationFrame(() => {
                const svgNode = document.getElementById("timeline");
                const gNode = svgNode?.querySelector("g");

                if (svgNode instanceof SVGSVGElement && gNode instanceof SVGGElement) {
                    const bbox = gNode.getBBox();

                    // Calculate scale to fit everything inside 12288 × 1200
                    const scaleX = width / bbox.width;
                    const scaleY = height / bbox.height;
                    const scale = Math.min(scaleX, scaleY); // uniform scaling

                    const translateX = -bbox.x * scale;
                    const translateY = -bbox.y * scale;
                    gNode.setAttribute("transform", `translate(${translateX}, ${translateY}) scale(${scale})`);


                    svgNode.setAttribute("viewBox", `0 0 ${width} ${height}`);

                    // After applying transform to gNode
                    const svgTitle = document.createElementNS("http://www.w3.org/2000/svg", "text");
                    svgTitle.textContent = "Chronospheres: A Temporal Anatomy of Dark";
                    svgTitle.setAttribute("id", "svg-title");
                    svgTitle.setAttribute("class", "mystery-heading");

                    // Append to the <g> group so it's affected by transform
                    gNode.appendChild(svgTitle);

                    // Position the title relative to graph bbox
                    const titleX = bbox.x + bbox.width - 48;
                    const titleY = bbox.y + bbox.height - 32;
                    svgTitle.setAttribute("x", titleX.toString());
                    svgTitle.setAttribute("y", titleY.toString());
                    svgTitle.setAttribute("text-anchor", "end");


                }
            });
        }
    })
    .catch((err) => console.error("Error loading data:", err));

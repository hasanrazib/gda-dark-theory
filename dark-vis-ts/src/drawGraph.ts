import * as d3 from "d3";
import { EventData } from "./types/EventData";
import { EdgeData } from "./types/EdgeData";
import { GraphImplementation } from "./types/GraphImplementation";

export function drawGraph(
    events: EventData[],
    edges: EdgeData[],
    svgSelector: string,
    graph: GraphImplementation
): void {
    const element = document.querySelector(svgSelector);

    if (!(element instanceof SVGSVGElement)) {
        throw new Error(`Element with selector "${svgSelector}" is not an SVGSVGElement.`);
    }

    const svg = d3.select(element) as d3.Selection<SVGSVGElement, unknown, null, undefined>;

    svg.selectAll("*").remove(); // clear previous content
    graph.render(svg, events, edges);
}
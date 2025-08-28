import * as d3 from "d3";
import { EventData } from "./EventData";
import { EdgeData } from "./EdgeData";

export interface GraphImplementation {
    render: (
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        events: EventData[],
        edges: EdgeData[]
    ) => void;
}
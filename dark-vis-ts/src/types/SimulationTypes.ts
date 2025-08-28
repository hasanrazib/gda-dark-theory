import * as d3 from "d3";
import { EventData } from "./EventData";

export interface SimulationNode extends EventData {
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number;
  fy?: number;
  index?: number;
}

export interface SimulationLink extends d3.SimulationLinkDatum<SimulationNode> {
  source: SimulationNode | string;
  target: SimulationNode | string;
  crossWorld?: boolean;
}
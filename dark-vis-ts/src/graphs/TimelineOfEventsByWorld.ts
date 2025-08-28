import * as d3 from "d3";
import { EventData } from "../types/EventData";
import { EdgeData } from "../types/EdgeData";
import { GraphImplementation } from "../types/GraphImplementation";

export const TimelineOfEventsByWorld: GraphImplementation = {
    render: (
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        events: EventData[],
        edges: EdgeData[]
    ) => {
        svg.selectAll("*").remove(); // Clear previous render

        const margin = { top: 40, right: 30, bottom: 40, left: 120 };
        const width = +svg.attr("width") - margin.left - margin.right;
        const height = +svg.attr("height") - margin.top - margin.bottom;

        const g = svg
            .append("g")
            .attr("transform", `translate(${margin.left},${margin.top})`);

        const worlds = Array.from(new Set(events.map((d) => d.World))).sort();
        const color = d3.scaleOrdinal(d3.schemeCategory10).domain(worlds);

        const x = d3
            .scaleTime()
            .domain(d3.extent(events, (d) => d.Date) as [Date, Date])
            .range([0, width]);

        const y = d3.scalePoint().domain(worlds).range([0, height]).padding(0.5);

        // Axes
        g.append("g").call(d3.axisLeft(y));
        g.append("g")
            .attr("transform", `translate(0,${height})`)
            .call(d3.axisBottom(x));

        // Tooltip
        const tooltip = d3
            .select("body")
            .append("div")
            .style("position", "absolute")
            .style("background", "#fff")
            .style("border", "1px solid #ccc")
            .style("padding", "5px")
            .style("pointer-events", "none")
            .style("opacity", 0)
            .style("color", "#000");

        // Circles
        g.selectAll("circle")
            .data(events)
            .enter()
            .append("circle")
            .attr("cx", (d) => x(d.Date))
            .attr("cy", (d) => y(d.World)!)
            .attr("r", 6)
            .attr("fill", (d) => color(d.World))
            .on("mouseover", (event, d) => {
                tooltip.transition().duration(200).style("opacity", 0.9);
                tooltip
                    .html(
                        `<strong>${d.Date.toDateString()}</strong><br/>
                        World: <strong>${d.World}</strong><br/>
                        ${d.Description}<br/>
                        Characters: ${d.Characters}`
                    )
                    .style("left", event.pageX + 10 + "px")
                    .style("top", event.pageY - 28 + "px");
            })
            .on("mouseout", () => {
                tooltip.transition().duration(300).style("opacity", 0);
            });
    }
};

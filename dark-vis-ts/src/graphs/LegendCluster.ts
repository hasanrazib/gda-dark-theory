import * as d3 from "d3";
import { EventData } from "../types/EventData";
import { EdgeData } from "../types/EdgeData";
import { GraphImplementation } from "../types/GraphImplementation";
import { clusterBuilder } from "../utils/clusterBuilder";
import { drawClusterVisualization } from "../utils/clusterDrawer";
import {
    CHARACTER_LIST,
    DEFAULT_COLOR_MAP,
} from "../config/CharacterConstants";

export const LegendCluster: GraphImplementation = {
    render: (
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        events: EventData[],
        edges: EdgeData[]
    ) => {
        svg.selectAll("*").remove(); // Clear any existing content
        const width = +svg.attr("width");
        const height = +svg.attr("height");
        const centerX = width / 2;
        const centerY = height / 2;
        const radiusStep = 25;
        const baseRadius = 100;

        // Outer legend box
        const legendContainerGroup = svg
            .append("g")
            .attr("transform", `translate(${centerX - 330}, 20)`); // Adjust for centering

        // Background box for entire legend
        legendContainerGroup
            .append("rect")
            .attr("x", 0)
            .attr("y", 0)
            .attr("width", 660)
            .attr("height", 800)
            .attr("fill", "#111")
            .attr("stroke", "#666")
            .attr("rx", 10);

        const legendEvents: EventData[] = [
            {
                ID: "50",
                Date: new Date("04-11-2019"),
                World: "Jonas",
                Description: "Example description #1",
                Characters: "claudia tiedemann (j)",
                ImportantTrigger: false,
                Death: false,
                ClusterID: 0,
            },
            {
                ID: "53",
                Date: new Date("05-11-2019"),
                World: "Jonas",
                Description: "Example description #2",
                Characters: "jonas kahnwald / adam (j)",
                ImportantTrigger: true,
                Death: false,
                ClusterID: 0,
            },
            {
                ID: "62",
                Date: new Date("07-11-2019"),
                World: "Jonas",
                Description: "Example description #3",
                Characters: "jonas kahnwald / adam (j), claudia tiedemann (j)",
                ImportantTrigger: false,
                Death: false,
                ClusterID: 0,
            },
            {
                ID: "63",
                Date: new Date("07-11-2019"),
                World: "Jonas",
                Description: "Example description #4",
                Characters: "elisabeth doppler (j), claudia tiedemann (j)",
                ImportantTrigger: false,
                Death: true,
                ClusterID: 0,
            },
            {
                ID: "80",
                Date: new Date("08-11-2019"),
                World: "Jonas",
                Description: "Example description #5",
                Characters: "elisabeth doppler (j)",
                ImportantTrigger: false,
                Death: false,
                ClusterID: 0,
            },
            {
                ID: "81",
                Date: new Date("08-11-2019"),
                World: "Jonas",
                Description: "Example description #6",
                Characters: "jonas kahnwald / adam (j)",
                ImportantTrigger: false,
                Death: false,
                ClusterID: 0,
            },
        ];

        const demoTimeTravelEdge: EdgeData = {
            ID: "0",
            Source: legendEvents[0].ID, // first event
            Target: legendEvents[legendEvents.length - 2].ID, // last event
            Type: "Succesfull Time Travel",
            Character: "jonas kahnwald / adam (j)",
        };

        const computedClusters = clusterBuilder(legendEvents);

        // Draw full radial cluster
        const clusterGroup = legendContainerGroup
            .append("g")
            .attr("transform", `translate(330, 575)`); // centered below legend

        drawClusterVisualization({
            svg: clusterGroup,
            cluster: computedClusters[0],
            centerX: 0, // relative to transform
            centerY: 0,
            innerEdges: [demoTimeTravelEdge],
            baseRadius,
            radiusStep,
        });

        legendContainerGroup
            .append("text")
            .attr("x", 120)
            .attr("y", 350)
            .attr("text-anchor", "middle")
            .text("Cluster Example")
            .attr("font-size", "15px")
            .attr("font-weight", "bold")
            .attr("fill", "#fff");

        // Character legend group with background box
        const charBoxWidth = 270;
        const charBoxPadding = 10;
        const charLineHeight = 24;
        const charHeaderHeight = 30;

        const legendGroup = legendContainerGroup
            .append("g")
            .attr("transform", `translate(30, 20)`)
            .attr("text-anchor", "start");

        // Background box
        legendGroup
            .append("rect")
            .attr("x", 0)
            .attr("y", 0)
            .attr("width", charBoxWidth)
            .attr(
                "height",
                CHARACTER_LIST.length * charLineHeight +
                    charHeaderHeight +
                    charBoxPadding
            )
            .attr("fill", "#1e1e1e")
            .attr("stroke", "#888")
            .attr("rx", 6);

        // Heading
        legendGroup
            .append("text")
            .attr("x", charBoxPadding)
            .attr("y", 20)
            .text("Characters")
            .attr("font-size", "16px")
            .attr("font-weight", "bold")
            .attr("fill", "#fff");

        // Character list
        CHARACTER_LIST.forEach((char, i) => {
            const color = DEFAULT_COLOR_MAP[char] || "#999";
            const yOffset = charHeaderHeight + i * charLineHeight;

            // Color box
            legendGroup
                .append("rect")
                .attr("x", charBoxPadding)
                .attr("y", yOffset)
                .attr("width", 18)
                .attr("height", 18)
                .attr("fill", color)
                .attr("stroke", "#000");

            // Label
            legendGroup
                .append("text")
                .attr("x", charBoxPadding + 26)
                .attr("y", yOffset + 14)
                .text(char)
                .attr("font-size", "14px")
                .attr("fill", "#fff");
        });

        const infoGroup = legendContainerGroup
            .append("g")
            .attr("transform", `translate(380, 200)`)
            .attr("text-anchor", "start");

        infoGroup
            .append("rect")
            .attr("x", 0)
            .attr("y", 0)
            .attr("width", 250)
            .attr("height", 150)
            .attr("fill", "#1e1e1e")
            .attr("stroke", "#888")
            .attr("rx", 6);

        const infoLines = [
            "Cluster Legend",
            "• Colored rings: Characters involved",
            "• Small ticks: Character appearance",
            "• Large white tick: First cluster event",
            "• Turquoise tick: Important event",
            "• Red tick: Death event",
            "• Dashed lines: (Time travel) connections",
        ];

        infoLines.forEach((line, i) => {
            infoGroup
                .append("text")
                .attr("x", 10)
                .attr("y", 20 + i * 18)
                .text(line)
                .attr("font-size", i === 0 ? "15px" : "13px")
                .attr("font-weight", i === 0 ? "bold" : "normal")
                .attr(
                    "fill",
                    line.includes("Red tick")
                        ? "#ff4c4c"
                        : line.includes("Turquoise")
                        ? "#40e0d0"
                        : "#eee"
                );
        });

        const arcLegend = legendContainerGroup
            .append("g")
            .attr("transform", `translate(380, 20)`)
            .attr("text-anchor", "start");

        // Background box
        arcLegend
            .append("rect")
            .attr("x", 0)
            .attr("y", 0)
            .attr("width", 250)
            .attr("height", 160)
            .attr("fill", "#1e1e1e")
            .attr("stroke", "#888")
            .attr("rx", 6);

        // Title
        arcLegend
            .append("text")
            .attr("x", 10)
            .attr("y", 20)
            .text("Overview Legend")
            .attr("font-size", "16px")
            .attr("font-weight", "bold")
            .attr("fill", "#fff");

        // Arc positions
        const arcYStart = 80;
        const arcGap = 30;

        // Upward arc
        arcLegend
            .append("path")
            .attr(
                "d",
                `M20,${arcYStart} Q65,${arcYStart - 25} 110,${arcYStart}`
            )
            .attr("stroke", "#40ce38")
            .attr("fill", "none")
            .attr("stroke-width", 2)
            .attr("stroke-dasharray", "4 2");

        arcLegend
            .append("text")
            .attr("x", 75)
            .attr("y", arcYStart - 30)
            .attr("text-anchor", "middle")
            .text("Time Travel to Future")
            .attr("font-size", "13px")
            .attr("fill", "#ccc");

        // Downward arc
        arcLegend
            .append("path")
            .attr(
                "d",
                `M20,${arcYStart + arcGap} Q65,${arcYStart + arcGap + 25} 110,${
                    arcYStart + arcGap
                }`
            )
            .attr("stroke", "#40ce38")
            .attr("fill", "none")
            .attr("stroke-width", 2)
            .attr("stroke-dasharray", "4 2");

        arcLegend
            .append("text")
            .attr("x", 75)
            .attr("y", arcYStart + arcGap + 40)
            .attr("text-anchor", "middle")
            .text("Time Travel to Past")
            .attr("font-size", "13px")
            .attr("fill", "#ccc");

        // World swap L-shape and label (right column)
        arcLegend
            .append("path")
            .attr(
                "d",
                `M170,${arcYStart - 5} L190,${arcYStart - 5} L190,${
                    arcYStart + 15
                }`
            )
            .attr("stroke", "#fcd000")
            .attr("fill", "none")
            .attr("stroke-width", 2);

        arcLegend
            .append("text")
            .attr("x", 170)
            .attr("y", arcYStart + 35)
            .text("World Swap")
            .attr("font-size", "13px")
            .attr("fill", "#ccc")
            .attr("alignment-baseline", "middle");
    },
};

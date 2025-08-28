import * as d3 from "d3";
import { EventData } from "../types/EventData";
import { EdgeData } from "../types/EdgeData";
import { GraphImplementation } from "../types/GraphImplementation";
import { loadEdgeData } from "../utils/loadEdgeData";
import { loadEventData } from "../utils/loadEventData";

export const OneClusterGraph: GraphImplementation = {
    render: (
        svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
        _events: EventData[],
        _edges: EdgeData[]
    ) => {
        svg.selectAll("*").remove(); // Clear existing content

        const width = +svg.attr("width");
        const height = +svg.attr("height");
        const centerX = width / 2;
        const centerY = height / 2;
        const radiusStep = 25;
        const baseRadius = 100;

        function polarToCartesian(
            cx: number,
            cy: number,
            r: number,
            angle: number
        ): [number, number] {
            return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
        }

        const characterList = [
            "Jonas Kahnwald / Adam (J)",
            "Martha Nielsen / Eve (M)",
            "Claudia Tiedemann (J)",
            "Noah / Hanno Tauber (J)",
            "Ulrich Nielsen (J)",
            "Elisabeth Doppler (J)",
            "Charlotte Doppler (J)",
            "Hannah Kahnwald (J)",
            "Helge Doppler (J)",
            "Bartosz Tiedemann (J)",
        ];

        Promise.all([
            loadEventData("/Dark_GD_Events-one-cluster.csv"),
            loadEdgeData("/Dark_GD_Edges-one-cluster.csv"),
        ]).then(([events, edges]) => {
            const filteredEvents = events;
            const eventMap = new Map(filteredEvents.map((e) => [e.ID, e]));

            const filteredEdges = edges.filter(
                (e) => eventMap.has(e.Source) && eventMap.has(e.Target)
            );

            const angleStep = (2 * Math.PI) / filteredEvents.length;

            const usedCharacters = characterList.filter((character) =>
                filteredEvents.some(
                    (event) =>
                        event.Characters && event.Characters.includes(character)
                )
            );

            const earthTonePalette = [
                "#4B352A",
                "#CA7842",
                "#B2CD9C",
                "#F0F2BD",
                "#A26745",
                "#D9B382",
                "#8E9775",
                "#FFE3A3",
                "#D4A276",
                "#7D7461",
            ];

            const characterColorMap: Record<string, string> = {};
            usedCharacters.forEach((char, index) => {
                characterColorMap[char] =
                    earthTonePalette[index % earthTonePalette.length];
            });

            // Draw character lanes (rings)
            const arcGenerator = d3
                .arc<d3.DefaultArcObject>()
                .startAngle(0)
                .endAngle(2 * Math.PI);
            usedCharacters.forEach((char, i) => {
                const arcObject = {
                    innerRadius: baseRadius + i * radiusStep,
                    outerRadius: baseRadius + (i + 1) * radiusStep,
                    startAngle: 0,
                    endAngle: 2 * Math.PI,
                };

                svg.append("path")
                    .attr("d", arcGenerator(arcObject)!)
                    .attr("transform", `translate(${centerX},${centerY})`)
                    .attr("fill", characterColorMap[char] || "gray")
                    .attr("stroke", "#000")
                    .attr("stroke-width", 0.5);
            });

            // Draw alternating event stripes
            const stripeArc = d3.arc<d3.DefaultArcObject>();
            filteredEvents.forEach((_, i) => {
                const m = filteredEvents.length % 2 == 0 ? 1 : 0;
                if (i % 2 === m) {
                    const centerAngle = i * angleStep - Math.PI / 2;
                    const arcData: d3.DefaultArcObject = {
                        innerRadius: baseRadius - radiusStep,
                        outerRadius:
                            baseRadius + usedCharacters.length * radiusStep,
                        startAngle: centerAngle - angleStep / 2 + angleStep / 2,
                        endAngle: centerAngle + angleStep / 2 + angleStep / 2,
                    };

                    const stripe = d3.arc<d3.DefaultArcObject>()(arcData);
                    if (stripe) {
                        svg.append("path")
                            .attr("d", stripe)
                            .attr(
                                "transform",
                                `translate(${centerX},${centerY})`
                            )
                            .attr("fill", "#000")
                            .attr("opacity", 0.06);
                    }
                }
            });

            // Draw event ticks and character involvement ticks
            filteredEvents.forEach((event, i) => {
                const angle = i * angleStep - Math.PI / 2;
                const tickInner = baseRadius - radiusStep;
                const tickOuter = baseRadius;

                // Event tick
                const [x1, y1] = polarToCartesian(
                    centerX,
                    centerY,
                    tickInner,
                    angle
                );
                const [x2, y2] = polarToCartesian(
                    centerX,
                    centerY,
                    tickOuter,
                    angle
                );

                svg.append("line")
                    .attr("x1", x1)
                    .attr("y1", y1)
                    .attr("x2", x2)
                    .attr("y2", y2)
                    .attr("stroke", i === 0 ? "#eee" : "#aaa")
                    .attr("stroke-width", 2)
                    .attr("stroke-linecap", "round");

                // Character involvement ticks
                usedCharacters.forEach((char, charIndex) => {
                    if (event.Characters && event.Characters.includes(char)) {
                        const tickRadius =
                            baseRadius +
                            charIndex * radiusStep +
                            radiusStep / 2;
                        const tickLength = 6;

                        const [cx1, cy1] = polarToCartesian(
                            centerX,
                            centerY,
                            tickRadius - tickLength / 2,
                            angle
                        );
                        const [cx2, cy2] = polarToCartesian(
                            centerX,
                            centerY,
                            tickRadius + tickLength / 2,
                            angle
                        );

                        svg.append("line")
                            .attr("x1", cx1)
                            .attr("y1", cy1)
                            .attr("x2", cx2)
                            .attr("y2", cy2)
                            .attr("stroke", "#333")
                            .attr("stroke-width", 4)
                            .attr("stroke-linecap", "round");
                    }
                });
            });

            // Optional: draw edges between events (in background)
            // Skip this if you want clean visual without clutter
            // const positions = new Map<number, [number, number]>();
            // filteredEvents.forEach((event, i) => {
            //     const angle = i * angleStep - Math.PI / 2;
            //     const x = centerX + eventRadius * Math.cos(angle);
            //     const y = centerY + eventRadius * Math.sin(angle);
            //     positions.set(+event.ID, [x, y]);
            // });

            // filteredEdges.forEach((edge) => {
            //     const [x1, y1] = positions.get(+edge.Source)!;
            //     const [x2, y2] = positions.get(+edge.Target)!;

            //     svg.append("path")
            //         .attr("d", `M${x1},${y1} Q${centerX},${centerY} ${x2},${y2}`)
            //         .attr("stroke", "gray")
            //         .attr("fill", "none")
            //         .attr("stroke-opacity", 0.3);
            // });
        });
    },
};

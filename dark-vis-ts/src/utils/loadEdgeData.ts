import * as d3 from "d3";
import { EdgeData } from "../types/EdgeData";

export async function loadEdgeData(csvPath: string): Promise<EdgeData[]> {
    const raw = await d3.csv(csvPath);

    const parsed = raw.map((d, i) => {
        const rawID = d["ID"]?.trim();
        const rawSource = d["Source"]?.trim();
        const rawTarget = d["Target"]?.trim();
        const rawType = d["Type"]?.trim() || "Normal";
        const rawDesc = d["Description"]?.trim() || "";
        const rawChar = d["Characters"]?.trim() || "";

        if (!rawID || !rawSource || !rawTarget) {
            console.warn(`Skipping malformed edge at row ${i}:`, d);
            return null;
        }

        const edge: EdgeData = {
            ID: rawID,
            Source: rawSource,
            Target: rawTarget,
            Type: rawType,
            Description: rawDesc,
            Character: rawChar
        };

        return edge;
    });

    console.log("Loaded edges with characters:", parsed.filter(e => e?.Character));
    return parsed.filter((e): e is EdgeData => e !== null);
}

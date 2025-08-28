import * as d3 from "d3";
import { EventData } from "../types/EventData";

export async function loadEventData(csvPath: string): Promise<EventData[]> {
    const parseDate = d3.timeParse("%d-%m-%Y");

    const rawData = await d3.csv(csvPath, (d): EventData | null => {
        const rawID = d["ID"]?.trim();
        const rawWorld = d["World"]?.trim() || "";
        const rawDate = d["Date"]?.trim();
        const rawDesc = d["Description"]?.trim() || "";
        const rawChars = d["Characters"]?.trim() || "";
        const rawTrigger = d["Important Trigger"]?.trim() === "True";
        const rawDeath = d["Death"]?.trim() === "True";
        const rawCluster = parseInt(d["Cluster_ID"] || "0");

        const date = parseDate(rawDate || "");
        if (!rawID || !date) return null;

        return {
            ID: rawID,
            Date: date,
            World: rawWorld,
            Description: rawDesc,
            Characters: rawChars,
            ImportantTrigger: rawTrigger,
            Death: rawDeath,
            ClusterID: rawCluster
        };
    });

    return rawData.filter((d): d is EventData => d !== null);
}

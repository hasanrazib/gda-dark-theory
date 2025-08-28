export interface EdgeData {
    ID: string;
    Source: string;
    Target: string;
    Type: string;
    Description?: string;
    Character: string;

    SourceWorld?: string;
    TargetWorld?: string;
    SourceCluster?: string;
    TargetCluster?: string;
    SourceEventId?: string;
    TargetEventId?: string;
}
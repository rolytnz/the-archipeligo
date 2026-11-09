import type {
    Region,
    RegionGraph
}
from "../types/index.js";

export interface RegionSmoothingService {

    smooth(
        regions: Region[],
        graph: RegionGraph,
        selector: (
            region: Region
        ) => number,
        setter: (
            region: Region,
            value: number
        ) => void,
        passes: number,
        minimum?: number,
        maximum?: number
    ): void;
}
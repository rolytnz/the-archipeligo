import type {
    Cell,
    RegionGraph
}
from "../types/index.js";

export interface RegionAdjacencyService {

    build(
        cells: Cell[],
        neighbors: Int32Array
    ): RegionGraph;
}
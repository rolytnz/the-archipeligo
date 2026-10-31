import type {
    Cell
}
from "../types/Cell.js";

import type {
    RegionGraph
}
from "../types/RegionGraph.js";

export interface RegionAdjacencyService {

    build(
        cells: Cell[],
        neighbors: Int32Array
    ): RegionGraph;
}
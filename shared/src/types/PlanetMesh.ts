import {
    Cell
}
from "./index.js";

export interface PlanetMesh {

    cells: Cell[];

    vertices: number[];

    indices: number[];

    neighbors: Int32Array;
}
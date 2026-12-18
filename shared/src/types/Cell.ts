import {
    WorldPosition
}
from "../models/index.js";


export interface Cell {

    /**
     * Unique cell identifier.
     *
     * Corresponds to the cell's index
     * within PlanetMesh.cells.
     */
    id: number;

    /**
     * Owning region.
     *
     * Climate, geology and other
     * regional information should be
     * obtained from the Region.
     */
    regionId: number;

    /**
     * Cell centre position on the planet.
     */
    center: WorldPosition;

    /**
     * Indicates whether procedural
     * generation has completed
     * for this cell.
     */
    seeded: boolean;
}


export interface CellNeighborhood {

    /**
     * Current cell occupied by the player.
     */
    current: Cell;

    /**
     * Cells directly adjacent to the
     * current cell.
     *
     * Usually five or six cells.
     */
    adjacent: Cell[];
}
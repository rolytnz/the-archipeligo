import type {
    Planet
}
from "./index.js";

export interface PlanetLoadResult {

    planet: Planet;

    loadedRegions: number;

    loadedCells: number;
}
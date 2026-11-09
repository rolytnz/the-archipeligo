import type {
    Planet,
    PlanetMesh,
    Region
}
from "./index.js";

export interface PlanetGenerationResult {

    planet: Planet;

    regions: Region[];

    mesh: PlanetMesh;
}
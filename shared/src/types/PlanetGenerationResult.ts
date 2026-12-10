import type {
    Planet,
    PlanetMesh,
    PlanetView,
    Region
}
from "./index.js";

export interface PlanetGenerationResult {

    planet: Planet;

    regions: Region[];

    mesh: PlanetMesh;

    planetView:
        PlanetView;
}
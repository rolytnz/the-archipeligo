import type {
    Planet,
    PlanetMesh,
    Region
}
from "@archipeligo/shared";

export interface PlanetGenerationResult {

    planet: Planet;

    regions: Region[];

    mesh: PlanetMesh;
}
import type {
    PlanetMesh
}
from "@archipeligo/shared";


export interface IRegionBoundarySmoothingService {

    smooth(
        mesh: PlanetMesh,
        passes: number
    ): void;
}
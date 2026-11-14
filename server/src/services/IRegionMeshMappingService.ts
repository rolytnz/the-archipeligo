import type {
    PlanetMesh
}
from "@archipeligo/shared";


export interface IRegionMeshMappingService {

    map(
        regionMesh: PlanetMesh,
        gameplayMesh: PlanetMesh
    ): void;
}
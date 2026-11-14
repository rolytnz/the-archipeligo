import type {
    PlanetMesh,
    Region
}
from "@archipeligo/shared";


export interface IRegionGrowthService {

    grow(
        planetSeed: bigint,
        regions: Region[],
        mesh: PlanetMesh
    ): void;
}

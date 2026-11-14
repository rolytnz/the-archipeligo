import type {
    PlanetMesh,
    Region
}
from "@archipeligo/shared";


export interface IRegionMergeService {

    merge(
        planetSeed: bigint,
        protoRegions: Region[],
        mesh: PlanetMesh,
        targetRegionCount: number
    ): Region[];
}
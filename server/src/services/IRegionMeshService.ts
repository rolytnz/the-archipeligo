import type {
    PlanetMesh,
    Region
}
from "@archipeligo/shared";


export interface IRegionMeshService {

    generate(
        subdivisions: number,
        regions: Region[]
    ): PlanetMesh;
}
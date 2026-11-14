import type {
    PlanetMesh,
    Region
}
from "@archipeligo/shared";

import type {
    IRegionMeshService
}
from "./IRegionMeshService.js";

import {
    PlanetMeshService
}
from "./PlanetMeshService.js";


export class RegionMeshService
    implements IRegionMeshService {

    private readonly meshService =
        new PlanetMeshService();

    public generate(
        subdivisions: number,
        regions: Region[]
    ): PlanetMesh {

        return this.meshService.generateMesh(
            subdivisions,
            regions
        );
    }
}
import type {
    PlanetMesh
}
from "@archipeligo/shared";



//
// sd8 positions and triangles only, as typed
// arrays (no cells, no neighbours). Used by
// server-side geometry work such as the
// exploration overlay.
//
export interface PlanetMeshGeometry {

    vertices:
        Float32Array;

    indices:
        Uint32Array;
}



export interface IPlanetMeshRepository {



    save(
        planetId: string,
        mesh: PlanetMesh
    ): Promise<void>;



    load(
        planetId: string
    ): Promise<PlanetMesh | null>;



    loadGeometry(
        planetId: string
    ): Promise<PlanetMeshGeometry | null>;



    exists(
        planetId: string
    ): Promise<boolean>;



    delete(
        planetId: string
    ): Promise<void>;
}

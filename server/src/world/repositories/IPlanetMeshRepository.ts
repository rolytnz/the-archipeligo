import type {
    PlanetMesh
}
from "@archipeligo/shared";

export interface IPlanetMeshRepository {

    save(
        planetId: string,
        mesh: PlanetMesh
    ): Promise<void>;

    load(
        planetId: string
    ): Promise<PlanetMesh | null>;

    exists(
        planetId: string
    ): Promise<boolean>;

    delete(
        planetId: string
    ): Promise<void>;
}
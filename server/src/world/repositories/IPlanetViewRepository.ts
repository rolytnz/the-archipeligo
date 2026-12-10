import type {
    PlanetView
}
from "@archipeligo/shared";


export interface IPlanetViewRepository {

    save(
        view: PlanetView
    ): Promise<void>;


    load(
        planetId: string
    ): Promise<PlanetView | null>;


    exists(
        planetId: string
    ): Promise<boolean>;


    delete(
        planetId: string
    ): Promise<void>;
}
import type {
    Island
}
from "@archipeligo/shared";


export interface IIslandRepository {

    insert(
        planetId: string,
        island: Island
    ): Promise<void>;

    findById(
        planetId: string,
        islandId: string
    ): Promise<Island | null>;

    loadByCells(
        planetId: string,
        cellIds: number[]
    ): Promise<Island[]>;
}

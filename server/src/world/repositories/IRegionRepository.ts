import type {
    Region
}
from "@archipeligo/shared";

export interface IRegionRepository {

    save(
        planetId: string,
        regions: Region[]
    ): Promise<void>;

    loadAll(
        planetId: string
    ): Promise<Region[]>;

    findById(
        planetId: string,
        regionId: number
    ): Promise<Region>;

    findByCellId(
        planetId: string,
        cellId: number
    ): Promise<Region>;

    count(
        planetId: string
    ): Promise<number>;
}
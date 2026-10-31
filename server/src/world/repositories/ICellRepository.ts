import type {
    Cell
}
from "@archipeligo/shared";

export interface CellLookupResult {

    cellId:
        number;

    regionId:
        string;
}

export interface ICellRepository {

    findById(
        planetId: string,
        cellId: number
    ): Promise<Cell>;

    loadAll(
        planetId: string
    ): Promise<Cell[]>;

    count(
        planetId: string
    ): Promise<number>;
}
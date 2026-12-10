// ICellRepository.ts
// CREATED: 2026-12-02 08:25 NZDT

import type {
    Cell,
    CellNeighborhood
}
from "@archipeligo/shared";



export interface ICellRepository {



    save(
        planetId: string,
        cells: Cell[],
        neighbors: Int32Array
    ): Promise<void>;



    loadAll(
        planetId: string
    ): Promise<Cell[]>;



    loadByRegion(
        planetId: string,
        regionId: number
    ): Promise<Cell[]>;



    findById(
        planetId: string,
        cellId: number
    ): Promise<Cell>;



    findNeighborhood(
        planetId: string,
        cellId: number
    ): Promise<CellNeighborhood>;



    //
    // True if toCellId is one of
    // fromCellId's (5 or 6) neighbours.
    //
    areNeighbors(
        planetId: string,
        fromCellId: number,
        toCellId: number
    ): Promise<boolean>;



    count(
        planetId: string
    ): Promise<number>;
}

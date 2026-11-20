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

    findById(
        planetId: string,
        cellId: number
    ): Promise<Cell>;

    findNeighborhood(
        planetId: string,
        cellId: number
    ): Promise<CellNeighborhood>;

    count(
        planetId: string
    ): Promise<number>;
}
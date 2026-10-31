export interface IGameCellRepository {

    /**
     * Marks a cell as visited by a player.
     *
     * Safe to call repeatedly.
     */
    markVisited(
        planetId: string,
        playerId: string,
        cellId: number
    ): Promise<void>;

    /**
     * Returns true if the player has
     * previously visited the cell.
     */
    hasVisited(
        planetId: string,
        playerId: string,
        cellId: number
    ): Promise<boolean>;

    /**
     * Returns all visited cells for the
     * player on the specified planet.
     */
    getVisitedCellIds(
        planetId: string,
        playerId: string
    ): Promise<number[]>;

    /**
     * Returns the number of cells the
     * player has discovered.
     */
    getVisitedCellCount(
        planetId: string,
        playerId: string
    ): Promise<number>;

    /**
     * Removes all visited-cell data for
     * the player on the specified planet.
     *
     * Useful when starting a new game.
     */
    clearVisitedCells(
        planetId: string,
        playerId: string
    ): Promise<void>;

    getMostRecentlyVisitedCellId(
        planetId: string,
        playerId: string
    ): Promise<number | null>;

    /*
    For Later Implementation

    getRecentlyVisitedCells()

    getVisitedCellsInRegion()

    getExplorationPercent()

    getLastVisitedCell()
    */
}
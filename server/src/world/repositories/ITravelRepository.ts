import type {
    TravelEntry
}
from "@archipeligo/shared";

export interface ITravelRepository {

    recordVisit(
        planetId: string,
        playerId: string,
        cellId: number
    ): Promise<void>;

    loadRecent(
        planetId: string,
        playerId: string,
        limit?: number
    ): Promise<TravelEntry[]>;
}
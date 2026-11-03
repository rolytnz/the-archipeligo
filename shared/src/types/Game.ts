
/**
* Authoritative persisted gameplay state.
*/

import type {
    WorldPosition
}
from "../models/index.js";

export interface Game {

    planetId: string;

    playerId: string;

    playerPosition: WorldPosition;

    currentCellId: number;

    exploredCells: Uint8Array;
}

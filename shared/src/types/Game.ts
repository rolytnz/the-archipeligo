
/**
* Authoritative persisted gameplay state.
*/

import type {
    WorldPosition 
} from "../models/WorldPosition.js";

export interface Game {

    planetId: string;

    playerId: string;

    playerPosition: WorldPosition;

    currentCellId: number;

    exploredCells: Uint8Array;
}

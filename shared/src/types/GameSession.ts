import {
    Cell,
}
from "./index.js";

import {
    WorldPosition
}
from "../models/index.js";

export interface GameSession {

    planetId:
        string;

    playerId:
        string;

    playerPosition:
        WorldPosition;
    
    currentCell: Cell;
}
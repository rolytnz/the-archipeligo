import {
    Cell,
    WorldPosition
}
from "@archipeligo/shared";

export interface GameSession {

    planetId:
        string;

    playerId:
        string;

    playerPosition:
        WorldPosition;
    
    currentCell: Cell;
}
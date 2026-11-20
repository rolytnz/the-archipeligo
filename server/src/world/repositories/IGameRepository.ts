import type {
    Game
}
from "@archipeligo/shared";


export interface IGameRepository {

    save(
        game: Game
    ): Promise<void>;

    saveTransition(
        game: Game
    ): Promise<void>;

    load(
        planetId: string,
        playerId: string
    ): Promise<Game | null>;

    exists(
        planetId: string,
        playerId: string
    ): Promise<boolean>;

    delete(
        planetId: string,
        playerId: string
    ): Promise<void>;

    listForPlayer(
        playerId: string
    ): Promise<Game[]>;
}
import type {
    Game
}
from "@archipeligo/shared";

import {
    IGameRepository
}
from "@/world/repositories/index.js";

export class GameService {

    public constructor(
        private readonly gameRepository: IGameRepository
    ) {
    }

    public async load(
        planetId: string,
        playerId: string
    ): Promise<Game | null> {

        return await this.gameRepository.load(
            planetId,
            playerId
        );
    }

    public async save(
        game: Game
    ): Promise<void> {

        await this.gameRepository.save(
            game
        );
    }

    public async exists(
        planetId: string,
        playerId: string
    ): Promise<boolean> {

        return await this.gameRepository.exists(
            planetId,
            playerId
        );
    }

    public async delete(
        planetId: string,
        playerId: string
    ): Promise<void> {

        await this.gameRepository.delete(
            planetId,
            playerId
        );
    }
}
import type {
    PlayerProfile
}
from "@archipeligo/shared";

export interface IPlayerProfileRepository {

    load(
        playerId: string
    ): Promise<
        PlayerProfile | null
    >;

    save(
        profile: PlayerProfile
    ): Promise<void>;

    exists(
        playerId: string
    ): Promise<boolean>;

    delete(
        playerId: string
    ): Promise<void>;

    list():
        Promise<
            PlayerProfile[]
        >;
}
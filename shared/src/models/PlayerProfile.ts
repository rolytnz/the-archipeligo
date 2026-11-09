import type {
    PlayerContact
}
from "./PlayerContact.js";

export interface PlayerProfile {

    id: string;

    displayName: string;

    contacts: PlayerContact[];

    expeditionPlanetIds:
        string[];
}
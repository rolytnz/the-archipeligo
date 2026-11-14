import type {
    PlayerContact
}
from "./PlayerContact.js";

import type {
    Language
}
from "../localization/index.js";

export interface PlayerProfile {

    id: string;

    displayName: string;

    language:
        Language;

    contacts: PlayerContact[];

    expeditionPlanetIds:
        string[];
}
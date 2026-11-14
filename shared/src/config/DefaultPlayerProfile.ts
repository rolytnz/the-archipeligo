import type {
    PlayerProfile
}
from "../models/index.js";

import type {
    Language
}
from "../localization/index.js";

export const DEFAULT_PLAYER_PROFILE:
    PlayerProfile = {

    id:
        "default",

    displayName:
        "Player",

    language:
        "en",

    contacts: [],

    expeditionPlanetIds: []

};
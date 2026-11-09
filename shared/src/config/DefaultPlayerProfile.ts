import type {
    PlayerProfile
}
from "../models/index.js";

export const DEFAULT_PLAYER_PROFILE:
    PlayerProfile = {

    id:
        "default",

    displayName:
        "Player",

    contacts: [],

    expeditionPlanetIds: []
};
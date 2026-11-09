import type {
    PlayerProfile,
}
from "../models/index.js";

import {
    DEFAULT_PLAYER_PROFILE
}
from "../config/index.js";

export class PlayerProfileService {

    private static currentProfile:
        PlayerProfile =
        DEFAULT_PLAYER_PROFILE;

    public static get current():
        PlayerProfile {

        return this.currentProfile;
    }

    public static set current(
        profile: PlayerProfile
    ) {

        this.currentProfile =
            profile;
    }
}
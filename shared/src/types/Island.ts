import type {
    WorldPosition
}
from "../models/index.js";

import type {
    IslandFeature
}
from "./IslandFeature.js";


export interface Island {

    /**
     * Unique island identifier.
     */
    id: string;

    /**
     * Display name.
     */
    name: string;

    /**
     * Deterministic generation seed.
     */
    seed: bigint;

    /**
     * Position on the planet.
     */
    location: WorldPosition;

    /**
     * Cell containing this island.
     */
    cellId: number;

    /**
     * Features associated with this island.
     *
     * Null when feature data has not
     * yet been loaded.
     */
    features:
        IslandFeature[] | null;
}
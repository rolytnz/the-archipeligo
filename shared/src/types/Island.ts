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
     * Current displayed island name.
     * Initially generated from seedname
     * and geocode.
     * Can be changed by the island owner.
     */
    name: string;

    /**
     * Original deterministic island name.
     * Generated from the island seed.
     * Never changes.
     */
    seedname: string;

    /**
     * Five-character Base36 geographical
     * code derived from island location.
     * Never changes.
     */
    geocode: string;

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
     * Approximate island radius
     * in world units (metres).
     */
    radius: number;

    /**
     * Version of the procedural
     * island generation algorithm.
     */
    generationVersion: number;

    /**
     * Features associated with this island.
     *
     * Null when feature data has not
     * yet been loaded.
     */
    features:
        IslandFeature[] | null;
}
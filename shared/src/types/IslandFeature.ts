export enum IslandFeatureKind {

    Resource =
        "Resource",

    Structure =
        "Structure"
}


export enum IslandFeatureOrigin {

    Generated =
        "Generated",

    Player =
        "Player"
}


export interface IslandPosition {

    /**
     * Distance east or west from the
     * centre of the island.
     *
     * Positive = east.
     * Negative = west.
     */
    eastMeters: number;

    /**
     * Distance north or south from the
     * centre of the island.
     *
     * Positive = north.
     * Negative = south.
     */
    northMeters: number;

    /**
     * Additional vertical offset from
     * the generated island surface.
     */
    heightOffsetMeters: number;
}


export interface IslandFeature {

    /**
     * Unique feature identifier.
     */
    id: string;

    /**
     * Island containing this feature.
     */
    islandId: string;

    /**
     * Definition used to determine
     * feature behaviour and presentation.
     *
     * Examples:
     *
     * resource.ironDeposit
     * resource.geothermalVent
     * structure.precursorRuin
     * structure.miningRig
     * structure.powerPlant
     */
    definitionId: string;

    /**
     * Broad feature classification.
     */
    kind: IslandFeatureKind;

    /**
     * How the feature came into existence.
     */
    origin: IslandFeatureOrigin;

    /**
     * Deterministic generation seed.
     */
    seed: bigint;

    /**
     * Position relative to the centre
     * of the island.
     */
    position: IslandPosition;

    /**
     * Heading relative to local north.
     *
     * 0.0 <= heading < 360.0
     */
    heading: number;

    /**
     * Player that created this feature.
     *
     * Null for generated features.
     */
    createdByPlayerId: string | null;
}
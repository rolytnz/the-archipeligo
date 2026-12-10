import {
    WorldPosition
}
from "../models/index.js";

import {
    CarrierLoadout
}
from "./index.js";

export interface Game {

    planetId:
        string;

    playerId:
        string;

    playerPosition:
        WorldPosition;

    playerHeading:
        // Carrier heading in degrees:
        // 0   = north
        // 90  = east
        // 180 = south
        // 270 = west
        number;

    currentCellId:
        number;

    exploredCells:
        Uint8Array;

    carrierLoadout:
        CarrierLoadout;
}

export function markCellExplored(
    game: Game,
    cellId: number
): void {

    const byteIndex =
        Math.floor(
            cellId /
            8
        );

    const bitIndex =
        cellId %
            8;

    const currentValue =
        game.exploredCells[
            byteIndex
        ];

    if (
        currentValue ===
        undefined
    ) {

        throw new Error(
            `Invalid explored cell bitmap index '${byteIndex}' for cell '${cellId}'.`
        );
    }

    game.exploredCells[
        byteIndex
    ] =
        currentValue |
        (
            1 <<
            bitIndex
        );


    //
    // Temporary verification for cell-transition testing.
    //

    const updatedValue =
        game.exploredCells[
            byteIndex
        ];

    if (
        updatedValue ===
        undefined
    ) {

        throw new Error(
            `Unable to verify explored cell '${cellId}'.`
        );
    }

    const explored =
        (
            updatedValue &
            (
                1 <<
                bitIndex
            )
        ) !==
        0;

    if (
        !explored
    ) {

        throw new Error(
            `Cell '${cellId}' was not marked as explored.`
        );
    }
}
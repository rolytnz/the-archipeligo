// IslandLocationCodec.ts
// Phase 9 M1: Five-character Base36 geographical label.
//
// This is a deterministic location fingerprint,
// not a reversible coordinate encoding or unique ID.


import {
    WorldPosition
}
from "../models/index.js";


//
//start
//


export class IslandLocationCodec {

    private static readonly Capacity =
        36 ** 5;


    public static encode(
        location: WorldPosition
    ): string {


        const bearing =
            location.bearing;


        const elevation =
            location.elevation;


        if (
            !Number.isFinite(bearing) ||
            !Number.isFinite(elevation) ||
            elevation < -90 ||
            elevation > 90
        ) {

            throw new Error(
                "Invalid island coordinates."
            );
        }


        //
        // Quantize coordinates before hashing.
        // Approximately 100 m latitude steps
        // on the 60,000 km-radius planet.
        // The code is only a label: collisions
        // remain possible even with 10 km spacing.
        //
        const longitude =
            ((bearing % 360) + 360) % 360;


        const latitudeUnits =
            Math.round(
                (elevation + 90) * 1000000
            );


        const longitudeUnits =
            Math.round(
                longitude * 1000000
            );


        //
        // Stable 32-bit integer mixing using
        // integer arithmetic only.
        //
        let hash =
            2166136261;


        for (
            const value
            of [latitudeUnits, longitudeUnits]
        ) {


            hash =
                Math.imul(
                    hash ^ (value >>> 0),
                    16777619
                ) >>> 0;
        }


        return (
            hash % IslandLocationCodec.Capacity
        ).toString(36).toUpperCase().padStart(5, "0");
    }
}

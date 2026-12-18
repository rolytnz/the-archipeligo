// IslandGenerator.ts
// Phase 9 M1: Deterministic island definitions.
//
// This module does not write to the database.
// The caller supplies the actual cell centre,
// neighbour centres, and final owning region.


import {
    type Island,
    type Region,
    IslandLocationCodec,
    WorldPosition
}
from "@archipeligo/shared";


import {
    SeedService
}
from "@/services/index.js";

import {
    IslandNameGenerator
}
from "./index.js";

//
//start
//


export interface IslandGenerationInput {

    planetSeed: bigint;

    cellId: number;

    center: WorldPosition;

    neighborCenters: WorldPosition[];

    region: Region;

    planetRadiusKm: number;
}


export class IslandGenerator {

    private readonly seedService =
        new SeedService();

    private readonly nameGenerator =
        new IslandNameGenerator();

    public generate(
        input: IslandGenerationInput
    ): Island[] {


        if (
            input.neighborCenters.length < 5 ||
            !Number.isFinite(input.planetRadiusKm) ||
            input.planetRadiusKm <= 0
        ) {

            throw new Error(
                "Island generation requires a valid cell neighbourhood and planet radius."
            );
        }


        const cellSeed =
            this.seedService.deriveSeed(
                input.planetSeed,
                `phase9-islands-v1:cell:${input.cellId}`
            );


        const density =
            this.clamp01(
                input.region.geology.islandDensity
            );


        //
        // Volcanism increases the number
        // of islands by up to 40%.
        //
        const volcanism =
            this.clamp01(
                input.region.geology.volcanism
            );


        const densityModifier =
            1 + volcanism * 0.4;


        const countRoll =
            this.random(
                cellSeed,
                "count"
            );


        const maximumCount =
            Math.round(
                (2 + 26 * density) *
                densityModifier
            );


        const islandCount =
            Math.floor(
                maximumCount *
                (0.55 + 0.45 * countRoll)
            );


        const safeRadiusKm =
            this.safePlacementRadiusKm(
                input
            );


        const clusters =
            Math.max(
                1,
                Math.min(
                    4,
                    Math.ceil(islandCount / 5)
                )
            );


        const clusterCenters:
            Array<{ east: number; north: number }> =
            [];


        for (
            let index = 0;
            index < clusters;
            index++
        ) {


            const angle =
                2 * Math.PI *
                this.random(
                    cellSeed,
                    `cluster:${index}:angle`
                );


            const distance =
                safeRadiusKm * 0.55 *
                Math.sqrt(
                    this.random(
                        cellSeed,
                        `cluster:${index}:distance`
                    )
                );


            clusterCenters.push({

                east:
                    Math.sin(angle) * distance,

                north:
                    Math.cos(angle) * distance
            });
        }


        const islands:
            Island[] =
            [];


        for (
            let index = 0;
            index < islandCount;
            index++
        ) {


            const seed =
                this.seedService.deriveSeed(
                    cellSeed,
                    `island:${index}`
                );


            const cluster =
                clusterCenters[index % clusters];


            const angle =
                2 * Math.PI *
                this.random(
                    seed,
                    "angle"
                );


            const spread =
                safeRadiusKm * 0.22 *
                Math.sqrt(
                    this.random(
                        seed,
                        "spread"
                    )
                );


            let east =
                cluster.east +
                Math.sin(angle) * spread;


            let north =
                cluster.north +
                Math.cos(angle) * spread;


            //
            // Conservative placement inside
            // the centre's nearest-neighbour
            // distance. Exact Voronoi ownership
            // is validated by the caller later.
            //
            const distance =
                Math.hypot(
                    east,
                    north
                );


            if (
                distance > safeRadiusKm &&
                distance > 0
            ) {

                east *=
                    safeRadiusKm / distance;

                north *=
                    safeRadiusKm / distance;
            }


            const location =
                this.offsetPosition(
                    input.center,
                    east,
                    north,
                    input.planetRadiusKm
                );


            //
            // Size category probabilities:
            // Tiny:       50%
            // Small:      20%
            // Medium:     15%
            // Large:      10%
            // Very Large:  5%
            //
            const sizeRoll =
                this.random(
                    seed,
                    "radius"
                );


            let minimumRadius: number;

            let maximumRadius: number;


            switch (
                true
            ) {

                case sizeRoll < 0.50:

                    minimumRadius = 125;
                    maximumRadius = 250;

                    break;


                case sizeRoll < 0.70:

                    minimumRadius = 250;
                    maximumRadius = 500;

                    break;


                case sizeRoll < 0.85:

                    minimumRadius = 500;
                    maximumRadius = 750;

                    break;


                case sizeRoll < 0.95:

                    minimumRadius = 750;
                    maximumRadius = 1250;

                    break;


                default:

                    minimumRadius = 1250;
                    maximumRadius = 2000;

                    break;
            }


            const radiusRoll =
                this.random(
                    seed,
                    "radius-within-category"
                );


            //
            // Volcanism increases average
            // radius within the category,
            // without exceeding its maximum.
            //
            const sizeModifier =
                1 + volcanism * 0.2;


            const baseRadius =
                minimumRadius +
                (
                    maximumRadius -
                    minimumRadius
                ) * radiusRoll;


            const radius =
                Math.round(
                    Math.min(
                        maximumRadius,
                        baseRadius * sizeModifier
                    )
                );

            const seedname =
                this.nameGenerator.generate(
                    seed
                );

            const geocode =
                IslandLocationCodec.encode(
                    location
                );

            const name =
                `${seedname}-${geocode}`;

            islands.push({

                id:
                    `island-${input.cellId}-${index}-${seed.toString(16)}`,

                name,

                seedname,

                geocode,

                seed,

                location,

                cellId:
                    input.cellId,

                radius,

                generationVersion:
                    1,

                features:
                    null
            });
        }


        return islands;
    }


    private random(
        seed: bigint,
        domain: string
    ): number {


        const value =
            this.seedService.deriveSeed(
                seed,
                domain
            );


        //
        // Convert the high 53 bits to a
        // reproducible JavaScript fraction.
        //
        return Number(
            value >> 11n
        ) / 9007199254740992;
    }


    private safePlacementRadiusKm(
        input: IslandGenerationInput
    ): number {


        let nearestKm =
            Number.POSITIVE_INFINITY;


        for (
            const neighbor
            of input.neighborCenters
        ) {

            nearestKm =
                Math.min(
                    nearestKm,
                    this.distanceKm(
                        input.center,
                        neighbor,
                        input.planetRadiusKm
                    )
                );
        }


        if (
            !Number.isFinite(nearestKm) ||
            nearestKm <= 0
        ) {

            throw new Error(
                "Cell neighbour centres must differ from the cell centre."
            );
        }


        return nearestKm * 0.42;
    }


    private distanceKm(
        a: WorldPosition,
        b: WorldPosition,
        radiusKm: number
    ): number {


        const radians =
            Math.PI / 180;


        const latitudeA =
            a.elevation * radians;


        const latitudeB =
            b.elevation * radians;


        const latitudeDifference =
            (b.elevation - a.elevation) * radians;


        const longitudeDifference =
            (b.bearing - a.bearing) * radians;


        const haversine =
            Math.sin(latitudeDifference / 2) ** 2 +
            Math.cos(latitudeA) *
            Math.cos(latitudeB) *
            Math.sin(longitudeDifference / 2) ** 2;


        return 2 * radiusKm *
            Math.asin(
                Math.sqrt(
                    Math.min(1, haversine)
                )
            );
    }


    private offsetPosition(
        center: WorldPosition,
        eastKm: number,
        northKm: number,
        radiusKm: number
    ): WorldPosition {


        const latitude =
            center.elevation * Math.PI / 180;


        const longitude =
            center.bearing * Math.PI / 180;


        const angularDistance =
            Math.hypot(
                eastKm,
                northKm
            ) / radiusKm;


        if (
            angularDistance === 0
        ) {

            return new WorldPosition(
                center.bearing,
                center.elevation
            );
        }


        const heading =
            Math.atan2(
                eastKm,
                northKm
            );


        const newLatitude =
            Math.asin(
                Math.sin(latitude) *
                Math.cos(angularDistance) +
                Math.cos(latitude) *
                Math.sin(angularDistance) *
                Math.cos(heading)
            );


        const newLongitude =
            longitude +
            Math.atan2(
                Math.sin(heading) *
                Math.sin(angularDistance) *
                Math.cos(latitude),
                Math.cos(angularDistance) -
                Math.sin(latitude) *
                Math.sin(newLatitude)
            );


        const bearing =
            ((newLongitude * 180 / Math.PI) % 360 + 360) % 360;


        return new WorldPosition(
            bearing,
            newLatitude * 180 / Math.PI
        );
    }


    private clamp01(
        value: number
    ): number {


        if (
            !Number.isFinite(value)
        ) {

            throw new Error(
                "Regional island density must be finite."
            );
        }


        return Math.max(
            0,
            Math.min(1, value)
        );
    }
}

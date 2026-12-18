// IslandSeparationService.ts
// Phase 9 M1: Deterministic coastline separation.
//
// Resolve a complete, reproducible candidate set before
// persisting any islands. No database access occurs here.


import type {
    Island
}
from "../types/index.js";


//
//start
//


export class IslandSeparationService {

    public static readonly MinimumCoastDistance =
        10000;


    public static resolve(
        candidates: readonly Island[],
        planetRadiusKm: number
    ): Island[] {


        if (
            !Number.isFinite(planetRadiusKm) ||
            planetRadiusKm <= 0
        ) {

            throw new Error(
                "Invalid planet radius."
            );
        }


        //
        // The priority order must not depend
        // on which player seeded a cell first.
        // This uses immutable island identity.
        //
        const ordered =
            [...candidates].sort(
                (a, b) =>
                    a.id < b.id ? -1 :
                    a.id > b.id ? 1 : 0
            );


        const accepted: Island[] =
            [];


        let previousId: string | null =
            null;


        for (
            const island
            of ordered
        ) {


            if (
                island.id === previousId
            ) {

                throw new Error(
                    `Duplicate island candidate ID: ${island.id}`
                );
            }


            previousId =
                island.id;


            if (
                !Number.isFinite(island.radius) ||
                island.radius <= 0
            ) {

                throw new Error(
                    `Invalid radius for ${island.id}`
                );
            }


            let permitted =
                true;


            for (
                const existing
                of accepted
            ) {


                const requiredDistance =
                    island.radius +
                    existing.radius +
                    IslandSeparationService.MinimumCoastDistance;


                const actualDistance =
                    this.surfaceDistanceMeters(
                        island,
                        existing,
                        planetRadiusKm
                    );


                if (
                    actualDistance < requiredDistance
                ) {

                    permitted =
                        false;

                    break;
                }
            }


            if (
                permitted
            ) {

                accepted.push(
                    island
                );
            }
        }


        return accepted;
    }


    public static surfaceDistanceMeters(
        first: Island,
        second: Island,
        planetRadiusKm: number
    ): number {


        const radians =
            Math.PI / 180;


        const latitudeA =
            first.location.elevation * radians;


        const latitudeB =
            second.location.elevation * radians;


        const latitudeDifference =
            latitudeB - latitudeA;


        const longitudeDifference =
            (second.location.bearing -
                first.location.bearing) * radians;


        const haversine =
            Math.sin(latitudeDifference / 2) ** 2 +
            Math.cos(latitudeA) *
            Math.cos(latitudeB) *
            Math.sin(longitudeDifference / 2) ** 2;


        return 2 * planetRadiusKm * 1000 *
            Math.asin(
                Math.sqrt(
                    Math.max(0, Math.min(1, haversine))
                )
            );
    }
}

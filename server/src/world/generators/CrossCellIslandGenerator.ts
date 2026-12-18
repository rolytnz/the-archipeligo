// CrossCellIslandGenerator.ts
// Phase 9 M1: Order-independent cell-boundary separation.
//
// All inputs must come from immutable planet geometry
// and final region statistics, never database seeding state.


import {
    type Island,
    IslandSeparationService
}
from "@archipeligo/shared";


import {
    IslandGenerator,
    type IslandGenerationInput
}
from "./index.js";


//
//start
//


export interface CrossCellIslandInput {

    current: IslandGenerationInput;

    //
    // Every cell whose candidate coastline
    // might approach the current cell's
    // candidates within 10 km.
    // Includes complete geometry and region
    // statistics for each neighbour.
    //
    adjacent: IslandGenerationInput[];
}


export class CrossCellIslandGenerator {

    private readonly generator =
        new IslandGenerator();


    public generate(
        input: CrossCellIslandInput
    ): Island[] {


        const current =
            input.current;


        const otherInputs =
            input.adjacent.filter(
                item => item.cellId !== current.cellId
            );


        const ids =
            [
                current.cellId,
                ...otherInputs.map(item => item.cellId)
            ];


        if (
            new Set(ids).size !== ids.length
        ) {

            throw new Error(
                "Duplicate cell generation inputs."
            );
        }


        for (
            const item
            of otherInputs
        ) {

            if (
                item.planetSeed !== current.planetSeed ||
                item.planetRadiusKm !== current.planetRadiusKm
            ) {

                throw new Error(
                    "Neighbour generation inputs must belong to the same planet."
                );
            }
        }


        //
        // Resolve collisions inside the current
        // cell first. Its candidates do not depend
        // on which cells have already been seeded.
        //
        const local =
            IslandSeparationService.resolve(
                this.generator.generate(current),
                current.planetRadiusKm
            );


        //
        // Compare against RAW neighbouring candidates,
        // not persisted or previously accepted ones.
        // Lower island IDs have permanent priority.
        // This may reject more islands than necessary,
        // but cannot change with exploration order.
        //
        const neighbors: Island[] =
            [];


        for (
            const item
            of otherInputs
        ) {

            neighbors.push(
                ...this.generator.generate(item)
            );
        }


        return local.filter(
            (island: Island) => {

                for (
                    const neighbor
                    of neighbors
                ) {

                    if (
                        neighbor.id >= island.id
                    ) {

                        continue;
                    }


                    const required =
                        island.radius +
                        neighbor.radius +
                        IslandSeparationService.MinimumCoastDistance;


                    const distance =
                        IslandSeparationService.surfaceDistanceMeters(
                            island,
                            neighbor,
                            current.planetRadiusKm
                        );


                    if (
                        distance < required
                    ) {

                        return false;
                    }
                }


                return true;
            }
        );
    }
}

// IslandGenerator.test.ts
// Phase 9 M1: Determinism, size distribution and volcanism.
//
// Pure generation tests. No database access or writes.


import assert
from "node:assert/strict";


import {
    test
}
from "node:test";


import {
    type Region,
    WorldPosition
}
from "@archipeligo/shared";


import {
    SeedService
}
from "../services/SeedService.js";


import {
    IslandGenerator,
    type IslandGenerationInput
}
from "../world/generators/IslandGenerator.js";


//
//start
//


const PlanetSeed =
    1234567890123456789n;


const generator =
    new IslandGenerator();


const seedService =
    new SeedService();


function makeInput(
    cellId: number,
    density: number = 0.5,
    volcanism: number = 0.5,
    planetSeed: bigint = PlanetSeed
): IslandGenerationInput {


    //
    // Synthetic geometry and region stats
    // are test fixtures, not actual cells.
    // The generator needs five or six
    // neighbouring centres.
    //
    const center =
        new WorldPosition(
            140,
            0
        );


    const neighborCenters =
        [
            new WorldPosition(140.2, 0),
            new WorldPosition(140.1, 0.17),
            new WorldPosition(139.9, 0.17),
            new WorldPosition(139.8, 0),
            new WorldPosition(139.9, -0.17),
            new WorldPosition(140.1, -0.17)
        ];


    const region: Region = {

        id:
            1,

        name:
            "Test Region",

        seed:
            123n,

        site:
            center,

        climate: {

            temperature:
                0.5,

            moisture:
                0.5
        },

        geology: {

            volcanism,

            islandDensity:
                density
        },

        activity: {

            ancientActivity:
                0.5,

            anomalyActivity:
                0.5
        }
    };


    return {

        planetSeed,

        cellId,

        center,

        neighborCenters,

        region,

        planetRadiusKm:
            60000
    };
}


function sizeCategory(
    seed: bigint
): number {


    //
    // Independent verification of the
    // category roll's documented thresholds.
    //
    const value =
        seedService.deriveSeed(
            seed,
            "radius"
        );


    const roll =
        Number(
            value >> 11n
        ) / 9007199254740992;


    switch (
        true
    ) {

        case roll < 0.50:
            return 0;

        case roll < 0.70:
            return 1;

        case roll < 0.85:
            return 2;

        case roll < 0.95:
            return 3;

        default:
            return 4;
    }
}


const radiusBounds =
    [
        [125, 250],
        [250, 500],
        [500, 750],
        [750, 1250],
        [1250, 2000]
    ];


test(
    "same planet and cell seed produce identical islands",
    () => {


        const input =
            makeInput(
                42
            );


        const first =
            generator.generate(
                input
            );


        const second =
            new IslandGenerator().generate(
                input
            );


        assert.ok(
            first.length > 0
        );


        assert.deepEqual(
            second,
            first
        );


        const otherCell =
            generator.generate(
                makeInput(43)
            );


        assert.notEqual(
            first[0].seed,
            otherCell[0].seed
        );


        const otherPlanet =
            generator.generate(
                makeInput(
                    42,
                    0.5,
                    0.5,
                    PlanetSeed + 1n
                )
            );


        assert.notEqual(
            first[0].seed,
            otherPlanet[0].seed
        );
    }
);


test(
    "generation order does not affect island definitions",
    () => {


        const ids =
            [
                101,
                102,
                103
            ];


        const forward =
            ids.map(
                id => generator.generate(
                    makeInput(id)
                )
            );


        const reversed =
            [...ids].reverse().map(
                id => generator.generate(
                    makeInput(id)
                )
            ).reverse();


        assert.deepEqual(
            forward,
            reversed
        );
    }
);


test(
    "size categories follow 50/20/15/10/5 weighting and radius limits",
    () => {


        const totals =
            [0, 0, 0, 0, 0];


        let total =
            0;


        for (
            let cellId = 0;
            cellId < 500;
            cellId++
        ) {


            const islands =
                generator.generate(
                    makeInput(
                        cellId,
                        0.7,
                        0.5
                    )
                );


            for (
                const island
                of islands
            ) {


                const category =
                    sizeCategory(
                        island.seed
                    );


                const [minimum, maximum] =
                    radiusBounds[category];


                assert.ok(
                    island.radius >= minimum &&
                    island.radius <= maximum,
                    `Radius ${island.radius} outside category ${category}`
                );


                totals[category]++;

                total++;
            }
        }


        assert.ok(
            total > 5000,
            "Sample is too small for distribution test"
        );


        const expected =
            [0.50, 0.20, 0.15, 0.10, 0.05];


        for (
            let category = 0;
            category < expected.length;
            category++
        ) {


            const actual =
                totals[category] / total;


            assert.ok(
                Math.abs(actual - expected[category]) < 0.025,
                `Category ${category}: expected ${expected[category]}, got ${actual}`
            );
        }
    }
);


test(
    "higher volcanism never reduces island count or matched island radius",
    () => {


        let lowCount =
            0;


        let highCount =
            0;


        let radiusIncreased =
            false;


        for (
            let cellId = 0;
            cellId < 100;
            cellId++
        ) {


            const low =
                generator.generate(
                    makeInput(cellId, 0.5, 0)
                );


            const high =
                generator.generate(
                    makeInput(cellId, 0.5, 1)
                );


            lowCount +=
                low.length;


            highCount +=
                high.length;


            assert.ok(
                high.length >= low.length,
                `Volcanism reduced count in cell ${cellId}`
            );


            for (
                let index = 0;
                index < low.length;
                index++
            ) {


                assert.equal(
                    high[index].seed,
                    low[index].seed
                );


                assert.ok(
                    high[index].radius >= low[index].radius,
                    `Volcanism reduced radius in cell ${cellId}`
                );


                if (
                    high[index].radius > low[index].radius
                ) {

                    radiusIncreased =
                        true;
                }
            }
        }


        assert.ok(
            highCount > lowCount,
            "Volcanism should increase aggregate island count"
        );


        assert.ok(
            radiusIncreased,
            "Volcanism should increase some island radii"
        );
    }
);


test(
    "generated island identity and dimensions remain valid",
    () => {


        const islands =
            generator.generate(
                makeInput(99, 1, 1)
            );


        const ids =
            new Set(
                islands.map(
                    island => island.id
                )
            );


        assert.equal(
            ids.size,
            islands.length
        );


        for (
            const island
            of islands
        ) {


            assert.equal(
                island.cellId,
                99
            );


            assert.equal(
                island.generationVersion,
                1
            );


            assert.ok(
                island.radius >= 125 &&
                island.radius <= 2000
            );


            assert.ok(
                island.location.bearing >= 0 &&
                island.location.bearing < 360
            );


            assert.ok(
                island.location.elevation >= -90 &&
                island.location.elevation <= 90
            );

            //
            // Verify generated island naming.
            //

            assert.match(
                island.seedname,
                /^[BCDFGHJKLMNPQRSTVWXYZ][AEIOU][BCDFGHJKLMNPQRSTVWXYZ]{2}[AEIOU][BCDFGHJKLMNPQRSTVWXYZ]$/i
            );


            assert.match(
                island.geocode,
                /^[A-Z0-9]{5}$/
            );


            assert.equal(
                island.name,
                `${island.seedname}-${island.geocode}`
            );
        }
    }
);

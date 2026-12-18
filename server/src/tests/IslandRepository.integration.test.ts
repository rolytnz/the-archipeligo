// IslandRepository.integration.test.ts
// Phase 9 M1: PostgreSQL integration test.
//
// Run against a disposable development database only.
// Requires at least one generated planet with cells.


import assert
from "node:assert/strict";


import {
    randomBytes,
    randomUUID
}
from "node:crypto";


import {
    test
}
from "node:test";


import {
    WorldPosition,
    type Island
}
from "@archipeligo/shared";


import {
    DatabaseFactory
}
from "../infrastructure/DatabaseFactory.js";


import {
    PostgresIslandRepository
}
from "../infrastructure/postgres/PostgresIslandRepository.js";


//
//start
//


test(
    "Island repository inserts and retrieves an island",
    async () => {


        if (
            process.env.ARCHIPELIGO_INTEGRATION_TEST !== "1"
        ) {

            throw new Error(
                "Set ARCHIPELIGO_INTEGRATION_TEST=1 to run this database-writing test."
            );
        }


        const pool =
            DatabaseFactory.getPool();


        const repository =
            new PostgresIslandRepository();


        //
        // Select a real cell so the foreign
        // key is valid. Do not create a planet
        // or alter the cell's seeded flag.
        //
        const cellResult =
            await pool.query(
                `
                select
                    planet_id,
                    id,
                    bearing,
                    elevation
                from cell
                order by
                    planet_id,
                    id
                limit 1
                `
            );


        assert.ok(
            cellResult.rows.length > 0,
            "Generate a planet before running this test."
        );


        const cell =
            cellResult.rows[0];


        const planetId: string =
            cell.planet_id;


        const islandId =
            `phase9-test-${randomUUID()}`;


        //
        // Use an unsigned 64-bit seed as a
        // decimal string in PostgreSQL.
        //
        const seed =
            BigInt(
                "0x" +
                randomBytes(8).toString("hex")
            );


        const island: Island = {

            id:
                islandId,

            name:
                "Tarsen-K7M4P",


            seedname:
                "Tarsen",

            geocode:
                "K7M4P",

            seed,

            location:
                new WorldPosition(
                    cell.bearing,
                    cell.elevation
                ),

            cellId:
                cell.id,

            radius:
                1250,

            generationVersion:
                1,

            features:
                null
        };


        try {


            const missing =
                await repository.findById(
                    planetId,
                    islandId
                );


            assert.equal(
                missing,
                null
            );


            await repository.insert(
                planetId,
                island
            );


            const loaded =
                await repository.findById(
                    planetId,
                    islandId
                );


            assert.ok(
                loaded,
                "Inserted island must be retrievable."
            );


            assert.equal(
                loaded.id,
                island.id
            );


            assert.equal(
                loaded.name,
                island.name
            );

            assert.equal(
                loaded.seedname,
                island.seedname
            );


            assert.equal(
                loaded.geocode,
                island.geocode
            );

            assert.equal(
                loaded.seed,
                island.seed
            );


            assert.equal(
                loaded.cellId,
                island.cellId
            );


            assert.equal(
                loaded.location.bearing,
                island.location.bearing
            );


            assert.equal(
                loaded.location.elevation,
                island.location.elevation
            );


            assert.equal(
                loaded.radius,
                island.radius
            );


            assert.equal(
                loaded.generationVersion,
                island.generationVersion
            );


            assert.equal(
                loaded.features,
                null
            );


            const nearby =
                await repository.loadByCells(
                    planetId,
                    [
                        cell.id
                    ]
                );


            assert.ok(
                nearby.some(
                    candidate =>
                        candidate.id === islandId
                ),
                "Cell lookup must include the test island."
            );


            const empty =
                await repository.loadByCells(
                    planetId,
                    []
                );


            assert.deepEqual(
                empty,
                []
            );
        }
        finally {


            //
            // Cleanup even when an assertion
            // fails. Only delete our test ID.
            //
            await pool.query(
                `
                delete from island
                where
                    planet_id = $1
                    and id = $2
                `,
                [
                    planetId,
                    islandId
                ]
            );
        }
    }
);

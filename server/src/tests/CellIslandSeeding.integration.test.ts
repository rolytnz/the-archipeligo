// CellIslandSeeding.integration.test.ts
// Phase 9 M1: Real PostgreSQL concurrency and rollback.
//
// Creates a disposable test planet using a small portion
// of an existing SD8 planet. Never modifies source cells.


import assert
from "node:assert/strict";


import {
    randomUUID
}
from "node:crypto";


import {
    test
}
from "node:test";


import {
    DatabaseFactory
}
from "../infrastructure/DatabaseFactory.js";


import {
    CellIslandSeedingService
}
from "../services/CellIslandSeedingService.js";


//
//start
//


test(
    "transactional island seeding is idempotent, concurrent and rolls back",
    async () => {


        if (
            process.env.ARCHIPELIGO_INTEGRATION_TEST !== "1"
        ) {

            throw new Error(
                "Set ARCHIPELIGO_INTEGRATION_TEST=1 for database-writing tests."
            );
        }


        const pool =
            DatabaseFactory.getPool();


        const sourceResult =
            await pool.query<{
                id: string;
                seed: string;
                radius_km: number;
                subdivisions: number;
                region_count: number;
            }>(
                `
                select p.id, p.seed, p.radius_km,
                       p.subdivisions, p.region_count
                from planet p
                where p.subdivisions = 8
                and exists
                (
                    select 1 from cell c
                    where c.planet_id = p.id
                )
                order by p.id
                limit 1
                `
            );


        assert.equal(
            sourceResult.rows.length,
            1,
            "A generated SD8 planet is required."
        );


        const source =
            sourceResult.rows[0];


        const rootResult =
            await pool.query<{ id: number }>(
                `
                select id from cell
                where planet_id = $1
                order by id
                limit 1
                `,
                [source.id]
            );


        const rootId =
            rootResult.rows[0].id;


        const planetId =
            `phase9-test-${randomUUID()}`;


        const service =
            new CellIslandSeedingService();


        try {


            await pool.query(
                `
                insert into planet
                (id, name, seed, radius_km, subdivisions, region_count)
                values ($1, $2, $3, $4, $5, $6)
                `,
                [
                    planetId,
                    "Phase 9 Transaction Test",
                    source.seed,
                    source.radius_km,
                    source.subdivisions,
                    source.region_count
                ]
            );


            //
            // Copy all regions (small), then the
            // root cell and three adjacency rings.
            // The third ring supplies geometry
            // for neighbours of second-ring cells.
            //
            await pool.query(
                `
                insert into region
                select $1, id, name, seed, bearing, elevation,
                       temperature, moisture, volcanism,
                       island_density, ancient_activity, anomaly_activity
                from region
                where planet_id = $2
                `,
                [planetId, source.id]
            );


            await pool.query(
                `
                with recursive neighborhood(id, depth) as
                (
                    select $3::integer, 0
                    union
                    select n.id, neighborhood.depth + 1
                    from neighborhood
                    join cell c
                      on c.planet_id = $2 and c.id = neighborhood.id
                    cross join lateral unnest(array[
                        c.neighbor_1, c.neighbor_2, c.neighbor_3,
                        c.neighbor_4, c.neighbor_5, c.neighbor_6
                    ]) as n(id)
                    where neighborhood.depth < 3 and n.id >= 0
                ), ids as
                (
                    select distinct id from neighborhood
                )
                insert into cell
                (
                    planet_id, id, region_id, seeded, bearing, elevation,
                    neighbor_1, neighbor_2, neighbor_3,
                    neighbor_4, neighbor_5, neighbor_6
                )
                select
                    $1, c.id, c.region_id, false, c.bearing, c.elevation,
                    c.neighbor_1, c.neighbor_2, c.neighbor_3,
                    c.neighbor_4, c.neighbor_5, c.neighbor_6
                from cell c
                join ids on ids.id = c.id
                where c.planet_id = $2
                `,
                [planetId, source.id, rootId]
            );


            //
            // Simultaneous requests must not
            // create duplicate island records.
            //
            const [first, second] =
                await Promise.all([
                    service.seedNeighborhood(planetId, rootId),
                    service.seedNeighborhood(planetId, rootId)
                ]);


            assert.deepEqual(
                first,
                second
            );


            const firstCount =
                await pool.query<{
                    seeded: string;
                    islands: string;
                }>(
                    `
                    select
                      (select count(*)::text from cell
                       where planet_id = $1 and seeded) as seeded,
                      (select count(*)::text from island
                       where planet_id = $1) as islands
                    `,
                    [planetId]
                );


            assert.ok(
                Number(firstCount.rows[0].seeded) >= 6
            );


            const repeat =
                await service.seedNeighborhood(planetId, rootId);


            assert.deepEqual(
                repeat,
                first
            );


            const repeatCount =
                await pool.query<{ count: string }>(
                    `select count(*)::text as count from island where planet_id = $1`,
                    [planetId]
                );


            assert.equal(
                repeatCount.rows[0].count,
                firstCount.rows[0].islands
            );


            //
            // Rollback test on a fresh unseeded
            // cell: make its regional density NaN.
            // The generator rejects non-finite
            // input after acquiring the row lock.
            //
            const unseededResult =
                await pool.query<{
                    id: number;
                    region_id: number;
                }>(
                    `
                    select id, region_id from cell
                    where planet_id = $1 and not seeded
                    order by id limit 1
                    `,
                    [planetId]
                );


            assert.ok(
                unseededResult.rows.length > 0,
                "Fixture needs an unseeded boundary cell."
            );


            const failedCell =
                unseededResult.rows[0];


            await pool.query(
                `
                update region set island_density = 'NaN'::float8
                where planet_id = $1 and id = $2
                `,
                [planetId, failedCell.region_id]
            );


            await assert.rejects(
                service.seedNeighborhood(planetId, failedCell.id)
            );


            const state =
                await pool.query<{
                    seeded: boolean;
                    count: string;
                }>(
                    `
                    select c.seeded,
                           (select count(*)::text from island i
                            where i.planet_id = c.planet_id
                              and i.cell_id = c.id) as count
                    from cell c
                    where c.planet_id = $1 and c.id = $2
                    `,
                    [planetId, failedCell.id]
                );


            assert.equal(state.rows[0].seeded, false);
            assert.equal(state.rows[0].count, "0");
        }
        finally {


            //
            // Cascades remove all fixture data.
            // Source planet is untouched.
            //
            await pool.query(
                `delete from planet where id = $1`,
                [planetId]
            );
        }
    }
);

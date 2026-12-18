// CrossCellIsland.integration.test.ts
// Phase 9 M1: Real SD8 PostgreSQL cell geometry tests.
// Read-only. Requires a generated planet and its cells/regions.


import assert
from "node:assert/strict";


import {
    test
}
from "node:test";


import {
    type Island,
    type Region,
    WorldPosition,
    IslandSeparationService
}
from "@archipeligo/shared";


import {
    DatabaseFactory
}
from "../infrastructure/DatabaseFactory.js";


import {
    CrossCellIslandGenerator
}
from "../world/generators/CrossCellIslandGenerator.js";


import type {
    IslandGenerationInput
}
from "../world/generators/IslandGenerator.js";


//
//start
//


type CellRow = {

    id: number;
    region_id: number;
    bearing: number;
    elevation: number;
    neighbor_1: number;
    neighbor_2: number;
    neighbor_3: number;
    neighbor_4: number;
    neighbor_5: number;
    neighbor_6: number;
};


type RegionRow = {

    id: number;
    name: string;
    seed: string;
    bearing: number;
    elevation: number;
    temperature: number;
    moisture: number;
    volcanism: number;
    island_density: number;
    ancient_activity: number;
    anomaly_activity: number;
};


function neighbors(
    cell: CellRow
): number[] {


    return [
        cell.neighbor_1,
        cell.neighbor_2,
        cell.neighbor_3,
        cell.neighbor_4,
        cell.neighbor_5,
        cell.neighbor_6
    ].filter(
        id => id >= 0
    );
}


test(
    "cross-cell separation using actual SD8 cells",
    async () => {


        const pool =
            DatabaseFactory.getPool();


        const planets =
            await pool.query(
                `
                select
                    p.id,
                    p.seed,
                    p.radius_km
                from planet p
                where p.subdivisions = 8
                and exists
                (
                    select 1
                    from cell c
                    where c.planet_id = p.id
                )
                order by p.id
                limit 1
                `
            );


        assert.ok(
            planets.rows.length > 0,
            "Generate an SD8 planet before running this test."
        );


        const planet =
            planets.rows[0];


        const planetSeed =
            BigInt(planet.seed);


        const radiusKm: number =
            planet.radius_km;


        //
        // Select representative equatorial,
        // northern, southern, and longitude
        // seam cells from real planet geometry.
        //
        const samples =
            await pool.query<CellRow>(
                `
                with ranked as
                (
                    select
                        c.*,
                        row_number() over
                        (
                            partition by
                            case
                                when elevation > 75 then 1
                                when elevation < -75 then 2
                                when bearing < 1 or bearing > 359 then 3
                                else 4
                            end
                            order by id
                        ) as sample_rank
                    from cell c
                    where planet_id = $1
                )
                select *
                from ranked
                where sample_rank <= 3
                order by id
                `,
                [planet.id]
            );


        assert.ok(
            samples.rows.length >= 4,
            "Insufficient real cell samples."
        );


        const generator =
            new CrossCellIslandGenerator();


        let checkedPairs =
            0;


        let checkedIslands =
            0;


        for (
            const root
            of samples.rows
        ) {


            //
            // Fetch the root, its immediate
            // neighbours, and the neighbours
            // of those cells, so each candidate
            // has its actual adjacent centres.
            //
            const firstIds =
                [root.id, ...neighbors(root)];


            const firstResult =
                await pool.query<CellRow>(
                    `
                    select *
                    from cell
                    where planet_id = $1
                    and id = any($2::integer[])
                    `,
                    [planet.id, firstIds]
                );


            const allIds =
                [...new Set(
                    firstResult.rows.flatMap(
                        cell => [cell.id, ...neighbors(cell)]
                    )
                )];


            const allResult =
                await pool.query<CellRow>(
                    `
                    select *
                    from cell
                    where planet_id = $1
                    and id = any($2::integer[])
                    `,
                    [planet.id, allIds]
                );


            const cellMap =
                new Map(
                    allResult.rows.map(
                        cell => [cell.id, cell]
                    )
                );


            const regionIds =
                [...new Set(
                    firstResult.rows.map(cell => cell.region_id)
                )];


            const regionResult =
                await pool.query<RegionRow>(
                    `
                    select *
                    from region
                    where planet_id = $1
                    and id = any($2::integer[])
                    `,
                    [planet.id, regionIds]
                );


            const regionMap =
                new Map<number, Region>();


            for (
                const row
                of regionResult.rows
            ) {


                regionMap.set(row.id, {

                    id: row.id,
                    name: row.name,
                    seed: BigInt(row.seed),
                    site: new WorldPosition(row.bearing, row.elevation),
                    climate: {
                        temperature: row.temperature,
                        moisture: row.moisture
                    },
                    geology: {
                        volcanism: row.volcanism,
                        islandDensity: row.island_density
                    },
                    activity: {
                        ancientActivity: row.ancient_activity,
                        anomalyActivity: row.anomaly_activity
                    }
                });
            }


            function inputFor(
                cell: CellRow
            ): IslandGenerationInput {


                const region =
                    regionMap.get(cell.region_id);


                assert.ok(region);


                const neighborCenters =
                    neighbors(cell).map(
                        id => {
                            const adjacent = cellMap.get(id);
                            assert.ok(adjacent, `Missing neighbour ${id}`);
                            return new WorldPosition(
                                adjacent.bearing,
                                adjacent.elevation
                            );
                        }
                    );


                return {
                    planetSeed,
                    cellId: cell.id,
                    center: new WorldPosition(cell.bearing, cell.elevation),
                    neighborCenters,
                    region,
                    planetRadiusKm: radiusKm
                };
            }


            const inputs =
                firstResult.rows.map(inputFor);


            const output =
                new Map<number, Island[]>();


            for (
                const current
                of inputs
            ) {


                const adjacent =
                    inputs.filter(item =>
                        neighbors(cellMap.get(current.cellId)!).includes(item.cellId)
                    );


                const forward =
                    generator.generate({ current, adjacent });


                const reversed =
                    generator.generate({
                        current,
                        adjacent: [...adjacent].reverse()
                    });


                assert.deepEqual(
                    forward,
                    reversed,
                    "Neighbour input order changed generation."
                );


                output.set(current.cellId, forward);
                checkedIslands += forward.length;
            }


            const all =
                [...output.values()].flat();


            for (
                let a = 0;
                a < all.length;
                a++
            ) {


                for (
                    let b = a + 1;
                    b < all.length;
                    b++
                ) {


                    const required =
                        all[a].radius + all[b].radius +
                        IslandSeparationService.MinimumCoastDistance;


                    const distance =
                        IslandSeparationService.surfaceDistanceMeters(
                            all[a], all[b], radiusKm
                        );


                    assert.ok(
                        distance + 0.001 >= required,
                        `Island separation failed: ${all[a].id} / ${all[b].id}`
                    );


                    checkedPairs++;
                }
            }
        }


        assert.ok(checkedIslands > 0);
        assert.ok(checkedPairs > 0);
    }
);

// CellIslandSeedingService.ts
// Phase 9 M1: Transactional, lazy island seeding.


import type {
    PoolClient
}
from "pg";


import {
    type Region,
    type Island,
    WorldPosition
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
    seeded: boolean;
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


export class CellIslandSeedingService {

    private readonly generator =
        new CrossCellIslandGenerator();


    private readonly islands =
        new PostgresIslandRepository();


    public async seedNeighborhood(
        planetId: string,
        currentCellId: number
    ): Promise<Island[]> {


        const pool =
            DatabaseFactory.getPool();


        const neighborhood =
            await pool.query<CellRow>(
                `
                select *
                from cell
                where planet_id = $1
                and id = $2
                `,
                [planetId, currentCellId]
            );


        if (
            neighborhood.rows.length !== 1
        ) {
            throw new Error(`Cell ${currentCellId} not found`);
        }


        const cellIds =
            [
                currentCellId,
                ...this.neighbors(neighborhood.rows[0])
            ];


        //
        // One transaction per cell, in stable
        // order. The same locked connection is
        // used for island inserts and the flag.
        //
        for (
            const cellId
            of [...new Set(cellIds)].sort((a, b) => a - b)
        ) {
            await this.seedOne(
                planetId,
                cellId
            );
        }


        return this.islands.loadByCells(
            planetId,
            cellIds
        );
    }


    private async seedOne(
        planetId: string,
        cellId: number
    ): Promise<void> {


        const pool =
            DatabaseFactory.getPool();


        const client =
            await pool.connect();


        try {
            await client.query("begin");


            const locked =
                await client.query<CellRow>(
                    `
                    select *
                    from cell
                    where planet_id = $1
                    and id = $2
                    for update
                    `,
                    [planetId, cellId]
                );


            if (locked.rows.length !== 1) {
                throw new Error(`Cell ${cellId} not found`);
            }


            if (locked.rows[0].seeded) {
                await client.query("commit");
                return;
            }


            const candidates =
                await this.loadInputs(
                    client,
                    planetId,
                    locked.rows[0]
                );


            const generated =
                this.generator.generate(
                    candidates
                );


            for (
                const island
                of generated
            ) {
                await this.islands.insert(
                    planetId,
                    island,
                    client
                );
            }


            await client.query(
                `
                update cell
                set seeded = true
                where planet_id = $1
                and id = $2
                `,
                [planetId, cellId]
            );


            await client.query("commit");
        }
        catch (error) {
            try {
                await client.query("rollback");
            }
            catch {
                // Preserve the original error.
            }
            throw error;
        }
        finally {
            client.release();
        }
    }


    private async loadInputs(
        client: PoolClient,
        planetId: string,
        root: CellRow
    ): Promise<{
        current: IslandGenerationInput;
        adjacent: IslandGenerationInput[];
    }> {


        const planetResult =
            await client.query<{
                seed: string;
                radius_km: number;
            }>(
                `select seed, radius_km from planet where id = $1`,
                [planetId]
            );


        if (planetResult.rows.length !== 1) {
            throw new Error(`Planet ${planetId} not found`);
        }


        const planet =
            planetResult.rows[0];


        const firstIds =
            [root.id, ...this.neighbors(root)];


        const firstResult =
            await client.query<CellRow>(
                `
                select * from cell
                where planet_id = $1
                and id = any($2::integer[])
                `,
                [planetId, firstIds]
            );


        if (firstResult.rows.length !== firstIds.length) {
            throw new Error("Incomplete first-ring cell geometry");
        }


        const allIds =
            [...new Set(firstResult.rows.flatMap(
                cell => [cell.id, ...this.neighbors(cell)]
            ))];


        const allResult =
            await client.query<CellRow>(
                `
                select * from cell
                where planet_id = $1
                and id = any($2::integer[])
                `,
                [planetId, allIds]
            );


        const cells =
            new Map(
                allResult.rows.map(row => [row.id, row])
            );


        const regionIds =
            [...new Set(firstResult.rows.map(row => row.region_id))];


        const regionResult =
            await client.query<RegionRow>(
                `
                select * from region
                where planet_id = $1
                and id = any($2::integer[])
                `,
                [planetId, regionIds]
            );


        const regions =
            new Map<number, Region>();


        for (
            const row
            of regionResult.rows
        ) {
            regions.set(row.id, {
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


        const inputs =
            firstResult.rows.map(
                cell => {
                    const region = regions.get(cell.region_id);
                    if (!region) {
                        throw new Error(`Region ${cell.region_id} not found`);
                    }
                    const neighborCenters =
                        this.neighbors(cell).map(
                            id => {
                                const neighbor = cells.get(id);
                                if (!neighbor) {
                                    throw new Error(`Neighbour cell ${id} missing`);
                                }
                                return new WorldPosition(
                                    neighbor.bearing,
                                    neighbor.elevation
                                );
                            }
                        );
                    return {
                        planetSeed: BigInt(planet.seed),
                        cellId: cell.id,
                        center: new WorldPosition(
                            cell.bearing,
                            cell.elevation
                        ),
                        neighborCenters,
                        region,
                        planetRadiusKm: planet.radius_km
                    };
                }
            );


        const current =
            inputs.find(item => item.cellId === root.id);


        if (!current) {
            throw new Error("Current cell generation input missing");
        }


        return {
            current,
            adjacent: inputs.filter(item => item.cellId !== root.id)
        };
    }


    private neighbors(
        cell: CellRow
    ): number[] {
        return [
            cell.neighbor_1,
            cell.neighbor_2,
            cell.neighbor_3,
            cell.neighbor_4,
            cell.neighbor_5,
            cell.neighbor_6
        ].filter(id => id >= 0);
    }
}

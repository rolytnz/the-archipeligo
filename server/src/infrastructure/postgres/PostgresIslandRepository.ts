// PostgresIslandRepository.ts
// Phase 9 M1: Island persistence.

import type {
    PoolClient
}
from "pg";

import {
    type Island,
    WorldPosition
}
from "@archipeligo/shared";


import type {
    IIslandRepository
}
from "@/world/index.js";


import {
    DatabaseFactory
}
from "../DatabaseFactory.js";


//
//start
//


export class PostgresIslandRepository
implements IIslandRepository {


    public async insert(
        planetId: string,
        island: Island,
        client?: PoolClient
    ): Promise<void> {

        const connection =
            client ?? DatabaseFactory.getPool();

        await connection.query(
            `
            insert into island
            (
                planet_id,
                id,
                cell_id,
                name,
                seedname,
                geocode,
                seed,
                bearing,
                elevation,
                radius,
                generation_version
            )
            values
            (
                $1, $2, $3, $4, $5,
                $6, $7, $8, $9, $10,
                $11
            )
            `,
            [
                planetId,
                island.id,
                island.cellId,
                island.name,
                island.seedname,
                island.geocode,
                island.seed.toString(),
                island.location.bearing,
                island.location.elevation,
                island.radius,
                island.generationVersion
            ]
        );
    }


    public async findById(
        planetId: string,
        islandId: string
    ): Promise<Island | null> {


        const pool =
            DatabaseFactory.getPool();


        const result =
            await pool.query(
                `
                select
                    id,
                    cell_id,
                    name,
                    seedname,
                    geocode,
                    seed,
                    bearing,
                    elevation,
                    radius,
                    generation_version
                from island
                where
                    planet_id = $1
                    and id = $2
                `,
                [
                    planetId,
                    islandId
                ]
            );


        if (
            result.rows.length === 0
        ) {

            return null;
        }


        return this.toIsland(
            result.rows[0]
        );
    }


    public async loadByCells(
        planetId: string,
        cellIds: number[]
    ): Promise<Island[]> {


        if (
            cellIds.length === 0
        ) {

            return [];
        }


        const pool =
            DatabaseFactory.getPool();


        const result =
            await pool.query(
                `
                select
                    id,
                    cell_id,
                    name,
                    seedname,
                    geocode,
                    seed,
                    bearing,
                    elevation,
                    radius,
                    generation_version
                from island
                where
                    planet_id = $1
                    and cell_id = any($2::integer[])
                order by
                    cell_id,
                    id
                `,
                [
                    planetId,
                    cellIds
                ]
            );


        return result.rows.map(
            row => this.toIsland(
                row
            )
        );
    }

    private toIsland(
        row: any
    ): Island {

        return {

            id:
                row.id,

            name:
                row.name,

            seedname:
                row.seedname,

            geocode:
                row.geocode,

            seed:
                BigInt(row.seed),

            location:
                new WorldPosition(
                    row.bearing,
                    row.elevation
                ),

            cellId:
                row.cell_id,

            radius:
                row.radius,

            generationVersion:
                row.generation_version,

            features:
                null
        };
    }
}

import {
    WorldPosition
}
from "@archipeligo/shared";

import type {
    Region
}
from "@archipeligo/shared";

import type {
    IRegionRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";

//
//start
//


export class PostgresRegionRepository
implements IRegionRepository {

    public async save(
        planetId: string,
        regions: Region[]
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete from region
            where planet_id = $1
            `,
            [
                planetId
            ]
        );

        for (
            const region
            of regions
        ) {

            await pool.query(
                `
                insert into region
                (
                    id,
                    planet_id,
                    name,
                    seed,

                    bearing,
                    elevation,

                    temperature,
                    moisture,

                    volcanism,
                    island_density,

                    ancient_activity,
                    anomaly_activity
                )
                values
                (
                    $1,$2,$3,$4,
                    $5,$6,
                    $7,$8,
                    $9,$10,
                    $11,$12
                )
                `,
                [

                    region.id,

                    planetId,

                    region.name,

                    region.seed.toString(),

                    region.site.bearing,

                    region.site.elevation,

                    region.climate.temperature,

                    region.climate.moisture,

                    region.geology.volcanism,

                    region.geology.islandDensity,

                    region.activity.ancientActivity,

                    region.activity.anomalyActivity
                ]
            );
        }
    }

    public async loadAll(
        planetId: string
    ): Promise<Region[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from region
                where
                    planet_id = $1
                order by id
                `,
                [
                    planetId
                ]
            );

        return result.rows.map(
            row => this.toRegion(
                row
            )
        );
    }

    public async findById(
        planetId: string,
        regionId: number
    ): Promise<Region> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from region
                where
                    planet_id = $1
                and
                    id = $2
                `,
                [
                    planetId,
                    regionId
                ]
            );

        if (
            result.rows.length === 0
        ) {

            throw new Error(
                `Region ${regionId} not found on planet ${planetId}`
            );
        }

        return this.toRegion(
            result.rows[0]
        );
    }

    public async findByCellId(
        planetId: string,
        cellId: number
    ): Promise<Region> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    r.*
                from
                    region r
                inner join
                    cell c
                on
                    c.planet_id = r.planet_id
                and
                    c.region_id = r.id
                where
                    c.planet_id = $1
                and
                    c.id = $2
                `,
                [
                    planetId,
                    cellId
                ]
            );

        if (
            result.rows.length === 0
        ) {

            throw new Error(
                `Region not found for cell ${cellId}`
            );
        }

        return this.toRegion(
            result.rows[0]
        );
    }

    public async count(
        planetId: string
    ): Promise<number> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    count(*) as count
                from
                    region
                where
                    planet_id = $1
                `,
                [
                    planetId
                ]
            );

        return Number(
            result.rows[0].count
        );
    }

    private toRegion(
        row: any
    ): Region {

        return {

            id:
                row.id,

            name:
                row.name,

            seed:
                BigInt(
                    row.seed
                ),

            site:
                new WorldPosition(

                    row.bearing,

                    row.elevation
                ),

            climate: {

                temperature:
                    row.temperature,

                moisture:
                    row.moisture
            },

            geology: {

                volcanism:
                    row.volcanism,

                islandDensity:
                    row.island_density
            },

            activity: {

                ancientActivity:
                    row.ancient_activity,

                anomalyActivity:
                    row.anomaly_activity
            }
        };
    }
}
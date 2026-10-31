import {
    Logger
}
from "@archipeligo/shared";

import type {
    Planet,
}
from "@archipeligo/shared";

import type {
    IPlanetRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";

//
//start
//


export class PostgresPlanetRepository
implements IPlanetRepository {

    public async save(
        planet: Planet
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            insert into planet
            (
                id,
                name,
                seed,
                radius_km,
                subdivisions,
                region_count
            )
            values
            (
                $1,$2,$3,$4,$5,$6
            )
            on conflict (id)
            do update
            set
                name = excluded.name,
                seed = excluded.seed,
                radius_km = excluded.radius_km,
                subdivisions = excluded.subdivisions,
                region_count = excluded.region_count
            `,
            [
                planet.id,
                planet.name,
                planet.seed.toString(),
                planet.radiusKm,
                planet.subdivisions,
                planet.regionCount
            ]
        );

        Logger.info(
            `Saved planet ${planet.id}`
        );
    }

    public async load(
        planetId: string
    ): Promise<Planet | null> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from planet
                where id = $1
                `,
                [
                    planetId
                ]
            );

        if (
            result.rows.length === 0
        ) {

            return null;
        }

        const row =
            result.rows[0];

        return {

            id:
                row.id,

            name:
                row.name,

            seed:
                BigInt(
                    row.seed
                ),

            radiusKm:
                row.radius_km,

            subdivisions:
                row.subdivisions,

            regionCount:
                row.region_count
        };
    }

    public async exists(
        planetId: string
    ): Promise<boolean> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select 1
                from planet
                where id = $1
                `,
                [
                    planetId
                ]
            );

        return (
            result.rowCount ?? 0
        ) > 0;
    }

    public async list():
        Promise<Planet[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    id,
                    name,
                    seed,
                    radius_km,
                    subdivisions,
                    region_count
                from planet
                order by created_at desc
                `
            );

        return result.rows.map(
            row => ({

                id:
                    row.id,

                name:
                    row.name,

                seed:
                    BigInt(
                        row.seed
                    ),

                radiusKm:
                    row.radius_km,

                subdivisions:
                    row.subdivisions,

                regionCount:
                    row.region_count
            })
        );
    }
}
import {
    WorldPosition
}
from "@archipeligo/shared";

import type {
    Cell
}
from "@archipeligo/shared";

import type {
    ICellRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";

//
//start
//


export class PostgresCellRepository
implements ICellRepository {

    public async save(
        planetId: string,
        cells: Cell[],
        neighbors: Int32Array
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete from cell
            where planet_id = $1
            `,
            [
                planetId
            ]
        );

        const batchSize =
            1000;

        for (
            let start = 0;
            start < cells.length;
            start += batchSize
        ) {

            const end =
                Math.min(
                    start + batchSize,
                    cells.length
                );

            const values:
                unknown[] =
                [];

            const placeholders:
                string[] =
                [];

            let index =
                1;

            for (
                let i = start;
                i < end;
                i++
            ) {

                const cell =
                    cells[i];

                const offset =
                    cell.id * 6;

                placeholders.push(
                    `(
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++},
                        $${index++}
                    )`
                );

                values.push(

                    planetId,

                    cell.id,

                    cell.regionId,

                    cell.center.bearing,

                    cell.center.elevation,

                    neighbors[offset],

                    neighbors[offset + 1],

                    neighbors[offset + 2],

                    neighbors[offset + 3],

                    neighbors[offset + 4],

                    neighbors[offset + 5]
                );
            }

            await pool.query(
                `
                insert into cell
                (
                    planet_id,
                    id,
                    region_id,

                    bearing,
                    elevation,

                    neighbor_1,
                    neighbor_2,
                    neighbor_3,
                    neighbor_4,
                    neighbor_5,
                    neighbor_6
                )
                values
                ${placeholders.join(",")}
                `,
                values
            );
        }
    }

    public async loadAll(
        planetId: string
    ): Promise<Cell[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from cell
                where
                    planet_id = $1
                order by id
                `,
                [
                    planetId
                ]
            );

        return result.rows.map(
            row => ({

                id:
                    row.id,

                regionId:
                    row.region_id,

                center:
                    new WorldPosition(

                        row.bearing,

                        row.elevation
                    )
            })
        );
    }

    public async findById(
        planetId: string,
        cellId: number
    ): Promise<Cell> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from cell
                where
                    planet_id = $1
                and
                    id = $2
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
                `Cell ${cellId} not found`
            );
        }

        const row =
            result.rows[0];

        return {

            id:
                row.id,

            regionId:
                row.region_id,

            center:
                new WorldPosition(

                    row.bearing,

                    row.elevation
                )
        };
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
                    cell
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
}
// PostgresCellRepository.ts
// CREATED: 2026-12-02 08:25 NZDT

import {
    type Cell,
    type CellNeighborhood,
    WorldPosition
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

//
// Rows per insert. 50k rows is a few MB
// of array text per statement.
//
const CellSaveChunkSize =
    50000;


export class PostgresCellRepository
implements ICellRepository {

    //
    // Bulk save (~655k rows at sd8).
    //
    // One transaction: delete, then large
    // chunks inserted with unnest() over
    // column arrays. Ten bind parameters
    // per chunk instead of 11,000, and a
    // single commit at the end.
    //
    public async save(
        planetId: string,
        cells: Cell[],
        neighbors: Int32Array
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        const client =
            await pool.connect();

        try {

            await client.query(
                "begin"
            );

            await client.query(
                `
                delete from cell
                where planet_id = $1
                `,
                [
                    planetId
                ]
            );

            for (
                let start = 0;
                start < cells.length;
                start += CellSaveChunkSize
            ) {

                const end =
                    Math.min(
                        start + CellSaveChunkSize,
                        cells.length
                    );

                await client.query(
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
                    select
                        $1,
                        *
                    from unnest(
                        $2::int4[],
                        $3::int4[],

                        $4::float8[],
                        $5::float8[],

                        $6::int4[],
                        $7::int4[],
                        $8::int4[],
                        $9::int4[],
                        $10::int4[],
                        $11::int4[]
                    )
                    `,
                    [
                        planetId,
                        ...this.toColumns(
                            cells,
                            neighbors,
                            start,
                            end
                        )
                    ]
                );
            }

            await client.query(
                "commit"
            );
        }
        catch (
            error
        ) {

            await client.query(
                "rollback"
            );

            throw error;
        }
        finally {

            client.release();
        }
    }

    //
    // Column arrays for one chunk.
    //
    // Must be plain arrays: node-postgres
    // sends typed arrays as bytea, not as
    // Postgres arrays.
    //
    private toColumns(
        cells: Cell[],
        neighbors: Int32Array,
        start: number,
        end: number
    ): number[][] {

        const count =
            end - start;

        const columns:
            number[][] =
            [];

        for (
            let c = 0;
            c < 10;
            c++
        ) {

            columns.push(
                new Array<number>(
                    count
                )
            );
        }

        for (
            let i = 0;
            i < count;
            i++
        ) {

            const cell =
                cells[start + i];

            const offset =
                cell.id * 6;

            columns[0][i] =
                cell.id;

            columns[1][i] =
                cell.regionId;

            columns[2][i] =
                cell.center.bearing;

            columns[3][i] =
                cell.center.elevation;

            for (
                let n = 0;
                n < 6;
                n++
            ) {

                columns[4 + n][i] =
                    neighbors[offset + n];
            }
        }

        return columns;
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
            row => this.toCell(
                row
            )
        );
    }

    //
    // Cells of one Region only (~1/96 of the
    // planet). Benefits from an index on
    // cell (planet_id, region_id).
    //
    public async loadByRegion(
        planetId: string,
        regionId: number
    ): Promise<Cell[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    id,
                    region_id,
                    seeded,
                    bearing,
                    elevation
                from cell
                where
                    planet_id = $1
                and
                    region_id = $2
                order by id
                `,
                [
                    planetId,
                    regionId
                ]
            );

        return result.rows.map(
            row => this.toCell(
                row
            )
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

        return this.toCell(
            result.rows[0]
        );
    }

    public async findNeighborhood(
        planetId: string,
        cellId: number
    ): Promise<CellNeighborhood> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                with current_cell as
                (
                    select
                        *
                    from cell
                    where
                        planet_id = $1
                    and
                        id = $2
                ),
                neighbor_ids as
                (
                    select
                        unnest
                        (
                            array
                            [
                                neighbor_1,
                                neighbor_2,
                                neighbor_3,
                                neighbor_4,
                                neighbor_5,
                                neighbor_6
                            ]
                        ) as id
                    from current_cell
                )
                select
                    c.id,
                    c.region_id,
                    c.seeded,
                    c.bearing,
                    c.elevation,
                    c.id = $2 as is_current
                from cell c
                where
                    c.planet_id = $1
                and
                (
                    c.id = $2
                    or
                    c.id in
                    (
                        select
                            id
                        from neighbor_ids
                        where
                            id >= 0
                    )
                )
                `,
                [
                    planetId,
                    cellId
                ]
            );

        if (
            result.rows.length ===
            0
        ) {

            throw new Error(
                `Cell ${cellId} not found`
            );
        }

        let current:
            Cell | null =
                null;

        const adjacent:
            Cell[] =
                [];

        for (
            const row
            of result.rows
        ) {

            const cell =
                this.toCell(
                    row
                );

            if (
                row.is_current
            ) {

                current =
                    cell;
            }
            else {

                adjacent.push(
                    cell
                );
            }
        }

        if (
            !current
        ) {

            throw new Error(
                `Current cell ${cellId} not found`
            );
        }

        return {
            current,
            adjacent
        };
    }

    //
    // Single primary-key lookup on the
    // source cell. Missing neighbours are
    // stored as -1, which never matches.
    //
    public async areNeighbors(
        planetId: string,
        fromCellId: number,
        toCellId: number
    ): Promise<boolean> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    1
                from cell
                where
                    planet_id = $1
                and
                    id = $2
                and
                    $3 in
                    (
                        neighbor_1,
                        neighbor_2,
                        neighbor_3,
                        neighbor_4,
                        neighbor_5,
                        neighbor_6
                    )
                `,
                [
                    planetId,
                    fromCellId,
                    toCellId
                ]
            );

        return result.rows.length > 0;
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

    private toCell(
        row: any
    ): Cell {

        return {

            id:
                row.id,

            regionId:
                row.region_id,

            center:
                new WorldPosition(

                    row.bearing,

                    row.elevation
                ),
                
             seeded:
                row.seeded
        };
    }
}

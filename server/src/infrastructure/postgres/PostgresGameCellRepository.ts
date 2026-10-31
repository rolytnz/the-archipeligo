import type {
    IGameCellRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";

//
//start
//


export class PostgresGameCellRepository
implements IGameCellRepository {

    public async markVisited(
        planetId: string,
        playerId: string,
        cellId: number
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            insert into game_cell
            (
                planet_id,
                player_id,
                cell_id
            )
            values
            (
                $1,
                $2,
                $3
            )
            on conflict
            (
                planet_id,
                player_id,
                cell_id
            )
            do nothing
            `,
            [
                planetId,
                playerId,
                cellId
            ]
        );
    }

    public async hasVisited(
        planetId: string,
        playerId: string,
        cellId: number
    ): Promise<boolean> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select 1
                from game_cell
                where
                    planet_id = $1
                and
                    player_id = $2
                and
                    cell_id = $3
                `,
                [
                    planetId,
                    playerId,
                    cellId
                ]
            );

        return (
            result.rowCount ?? 0
        ) > 0;
    }

    public async getVisitedCellIds(
        planetId: string,
        playerId: string
    ): Promise<number[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    cell_id
                from
                    game_cell
                where
                    planet_id = $1
                and
                    player_id = $2
                order by
                    visited_at
                `,
                [
                    planetId,
                    playerId
                ]
            );

        return result.rows.map(
            row =>
                row.cell_id
        );
    }

    public async getVisitedCellCount(
        planetId: string,
        playerId: string
    ): Promise<number> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    count(*) as count
                from
                    game_cell
                where
                    planet_id = $1
                and
                    player_id = $2
                `,
                [
                    planetId,
                    playerId
                ]
            );

        return Number(
            result.rows[0].count
        );
    }

    public async clearVisitedCells(
        planetId: string,
        playerId: string
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete
            from game_cell
            where
                planet_id = $1
            and
                player_id = $2
            `,
            [
                planetId,
                playerId
            ]
        );
    }

    public async getMostRecentlyVisitedCellId(
      planetId: string,
      playerId: string
    ): Promise<number | null> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    cell_id
                from
                    game_cell
                where
                    planet_id = $1
                and
                    player_id = $2
                order by
                    visited_at desc
                limit 1
                `,
                [
                    planetId,
                    playerId
                ]
            );

        if (
            result.rows.length === 0
        ) {

            return null;
        }

        return result.rows[0]
            .cell_id;
    }
}
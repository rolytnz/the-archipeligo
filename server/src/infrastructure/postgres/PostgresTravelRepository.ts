import type {
    TravelEntry
}
from "@archipeligo/shared";

import type {
    ITravelRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";

//
//start
//


export class PostgresTravelRepository
implements ITravelRepository {

    public async recordVisit(
        planetId: string,
        playerId: string,
        cellId: number
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            insert into game_travel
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
            `,
            [
                planetId,
                playerId,
                cellId
            ]
        );
    }

    public async loadRecent(
        planetId: string,
        playerId: string,
        limit = 1000
    ): Promise<TravelEntry[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    cell_id,
                    visited_at
                from game_travel
                where
                    planet_id = $1
                and
                    player_id = $2
                order by
                    sequence_id desc
                `,
                [
                    planetId,
                    playerId
                ]
            );

        return result.rows.map(
            row => ({

                cellId:
                    row.cell_id,

                visitedAt:
                    row.visited_at
            })
        );
    }
}
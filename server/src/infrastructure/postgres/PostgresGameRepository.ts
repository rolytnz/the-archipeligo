import type {
    Game
}
from "@archipeligo/shared";

import {
    WorldPosition
}
from "@archipeligo/shared";

import type {
    IGameRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../index.js";

//
//start
//

export class PostgresGameRepository
implements IGameRepository {

    public async save(
        game: Game
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        const client =
            await pool.connect();

        try {

            await client.query(
                `
                insert into game
                (
                    planet_id,
                    player_id,

                    player_bearing,
                    player_elevation,

                    current_cell_id,

                    explored_cells
                )
                values
                (
                    $1,$2,$3,$4,$5,$6
                )
                on conflict
                (
                    planet_id,
                    player_id
                )
                do update
                set

                    player_bearing =
                        excluded.player_bearing,

                    player_elevation =
                        excluded.player_elevation,

                    current_cell_id =
                        excluded.current_cell_id,

                    explored_cells =
                        excluded.explored_cells,

                    updated_at =
                        now()
                `,
                [
                    game.planetId,

                    game.playerId,

                    game.playerPosition.bearing,

                    game.playerPosition.elevation,

                    game.currentCellId,

                    Buffer.from(
                        game.exploredCells
                    )
                ]
            );
        }
        finally {

            client.release();
        }
    }

    public async load(
        planetId: string,
        playerId: string
    ): Promise<Game | null> {

        const pool =
            DatabaseFactory.getPool();

        const client =
            await pool.connect();

        try {

            const result =
                await client.query(
                    `
                    select *
                    from game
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

            if (
                result.rows.length === 0
            ) {

                return null;
            }

            return this.toGame(
                result.rows[0]
            );
        }
        finally {

            client.release();
        }
    }

    public async exists(
        planetId: string,
        playerId: string
    ): Promise<boolean> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select 1
                from game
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

        return result.rows.length > 0;
    }

    public async delete(
        planetId: string,
        playerId: string
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete
            from game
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

    public async listForPlayer(
        playerId: string
    ): Promise<Game[]> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from game
                where player_id = $1
                order by updated_at desc
                `,
                [
                    playerId
                ]
            );

        return result.rows.map(
            row =>
                this.toGame(
                    row
                )
        );
    }

    private toGame(
        row: any
    ): Game {

        return {

            planetId:
                row.planet_id,

            playerId:
                row.player_id,

            playerPosition:
                new WorldPosition(

                    row.player_bearing,

                    row.player_elevation
                ),

            currentCellId:
                row.current_cell_id,

            exploredCells:
                new Uint8Array(
                    row.explored_cells
                )
        };
    }
}
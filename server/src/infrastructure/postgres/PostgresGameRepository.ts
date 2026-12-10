
import {
    type Game,
    WorldPosition,
    CarrierLoadoutCodec,
    Logger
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

// start

export class PostgresGameRepository
implements IGameRepository {

    public async save(
        game: Game
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        Logger.debug(
            `Saving carrier loadout: ${JSON.stringify(
                game.carrierLoadout,
            )}`,
        );

        await pool.query(
            `
            insert into game
            (
                planet_id,
                player_id,

                player_bearing,
                player_elevation,
                player_heading,

                current_cell_id,

                carrier_loadout,

                explored_cells
            )
            values
            (
                $1,
                $2,
                $3,
                $4,
                $5,
                $6,
                $7,
                $8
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

                player_heading =
                    excluded.player_heading,

                current_cell_id =
                    excluded.current_cell_id,

                explored_cells =
                    excluded.explored_cells,

                carrier_loadout =
                    excluded.carrier_loadout,

                updated_at =
                    now()
            `,
            [
                game.planetId,

                game.playerId,

                game.playerPosition.bearing,

                game.playerPosition.elevation,

                game.playerHeading,

                game.currentCellId,

                Buffer.from(
                    CarrierLoadoutCodec.encode(
                        game.carrierLoadout,
                    ),
                ),

                Buffer.from(
                    game.exploredCells
                )
            ]
        );
    }


    public async saveTransition(
        game: Game
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        const client =
            await pool.connect();

        try {

            await client.query(
                "begin"
            );

            Logger.debug(
                `Saving carrier loadout: ${JSON.stringify(
                    game.carrierLoadout,
                )}`,
            );

            const result =
                await client.query(
                    `
                    update game
                    set
                        player_bearing = $3,
                        player_elevation = $4,
                        player_heading = $5,
                        current_cell_id = $6,
                        carrier_loadout = $7,
                        explored_cells = $8,
                        updated_at = now()
                    where
                        planet_id = $1
                    and
                        player_id = $2
                    `,
                    [
                        game.planetId,

                        game.playerId,

                        game.playerPosition.bearing,

                        game.playerPosition.elevation,

                        game.playerHeading,

                        game.currentCellId,

                        Buffer.from(
                            CarrierLoadoutCodec.encode(
                                game.carrierLoadout,
                            ),
                        ),

                        Buffer.from(
                            game.exploredCells
                        )
                    ]
                );

            if (
                result.rowCount !==
                    1
            ) {

                throw new Error(
                    `Game for player '${game.playerId}' ` +
                    `on planet '${game.planetId}' was not found.`
                );
            }

            await client.query(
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
                    game.planetId,

                    game.playerId,

                    game.currentCellId
                ]
            );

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


    public async load(
        planetId: string,
        playerId: string
    ): Promise<Game | null> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    planet_id,
                    player_id,
                    player_bearing,
                    player_elevation,
                    player_heading,
                    current_cell_id,
                    carrier_loadout,
                    explored_cells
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
            result.rows.length ===
                0
        ) {

            return null;
        }

        return this.toGame(
            result.rows[0]
        );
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
                select
                    1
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

        return result.rows.length >
            0;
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
                select
                    planet_id,
                    player_id,
                    player_bearing,
                    player_elevation,
                    player_heading,
                    current_cell_id,
                    carrier_loadout,
                    explored_cells
                from game
                where
                    player_id = $1
                order by
                    updated_at desc
                `,
                [
                    playerId
                ]
            );

        return result.rows.map(
            (
                row: Record<
                    string,
                    unknown
                >
            ) =>
                this.toGame(
                    row
                )
        );
    }


    private toGame(
        row: Record<
            string,
            any
        >
    ): Game {

        const carrierLoadout =
            CarrierLoadoutCodec.decode(
                new Uint8Array(
                    row.carrier_loadout,
                ),
            );

        Logger.debug(
            `Loaded carrier loadout: ${JSON.stringify(
                carrierLoadout,
            )}`,
        );

        return {

            planetId:
                row.planet_id,

            playerId:
                row.player_id,

            playerPosition:
                new WorldPosition(

                    Number(
                        row.player_bearing
                    ),

                    Number(
                        row.player_elevation
                    )
                ),

            playerHeading:
                Number(
                    row.player_heading
                ),

            currentCellId:
                Number(
                    row.current_cell_id
                ),

            exploredCells:
                new Uint8Array(
                    row.explored_cells
                ),
            
            carrierLoadout
            
        };
    }
}
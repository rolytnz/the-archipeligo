import type {
    Language,
    PlayerProfile
}
from "@archipeligo/shared";

import {
    IPlayerProfileRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";


export class PostgresPlayerProfileRepository
implements IPlayerProfileRepository {

    public async load(
        playerId: string
    ): Promise<
        PlayerProfile | null
    > {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    id,
                    display_name,
                    language,
                    contacts,
                    expedition_planet_ids
                from player_profile
                where id = $1
                `,
                [
                    playerId
                ]
            );

        if (
            result.rows.length === 0
        ) {

            return null;
        }

        const row =
            result.rows[0];

        return this.toPlayerProfile(
            row
        );
    }


    public async save(
        profile: PlayerProfile
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            insert into player_profile
            (
                id,
                display_name,
                language,
                contacts,
                expedition_planet_ids
            )
            values
            (
                $1,
                $2,
                $3,
                $4,
                $5
            )
            on conflict
            (
                id
            )
            do update
            set
                display_name =
                    excluded.display_name,

                language =
                    excluded.language,

                contacts =
                    excluded.contacts,

                expedition_planet_ids =
                    excluded.expedition_planet_ids
            `,
            [
                profile.id,

                profile.displayName,

                profile.language,

                JSON.stringify(
                    profile.contacts
                ),

                JSON.stringify(
                    profile.expeditionPlanetIds
                )
            ]
        );
    }


    public async exists(
        playerId: string
    ): Promise<boolean> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select 1
                from player_profile
                where id = $1
                `,
                [
                    playerId
                ]
            );

        return result.rows.length > 0;
    }


    public async delete(
        playerId: string
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete
            from player_profile
            where id = $1
            `,
            [
                playerId
            ]
        );
    }


    public async list():
        Promise<
            PlayerProfile[]
        > {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    id,
                    display_name,
                    language,
                    contacts,
                    expedition_planet_ids
                from player_profile
                order by display_name
                `
            );

        return result.rows.map(
            row =>
                this.toPlayerProfile(
                    row
                )
        );
    }


    private toPlayerProfile(
        row: any
    ): PlayerProfile {

        return {

            id:
                row.id,

            displayName:
                row.display_name,

            language:
                this.parseLanguage(
                    row.language
                ),

            contacts:
                typeof row.contacts ===
                    "string"
                        ? JSON.parse(
                            row.contacts
                        )
                        : row.contacts,

            expeditionPlanetIds:
                typeof row.expedition_planet_ids ===
                    "string"
                        ? JSON.parse(
                            row.expedition_planet_ids
                        )
                        : row.expedition_planet_ids
        };
    }


    private parseLanguage(
        value: unknown
    ): Language {

        switch (
            value
        ) {

            case "en":
            case "mi":

                return value;

            default:

                return "en";
        }
    }
}
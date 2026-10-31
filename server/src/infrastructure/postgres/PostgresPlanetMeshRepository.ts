import type {
    PlanetMesh
}
from "@archipeligo/shared";

import type {
    IPlanetMeshRepository
}
from "@/world/repositories/index.js";

import {
    DatabaseFactory
}
from "../DatabaseFactory.js";

//
//start
//


export class PostgresPlanetMeshRepository
implements IPlanetMeshRepository {

    public async save(
        planetId: string,
        mesh: PlanetMesh
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete from planet_mesh
            where planet_id = $1
            `,
            [
                planetId
            ]
        );

        const vertices =
            Buffer.from(
                new Float32Array(
                    mesh.vertices
                ).buffer
            );

        const indices =
            Buffer.from(
                new Uint32Array(
                    mesh.indices
                ).buffer
            );

        const neighbors =
            Buffer.from(
                new Int32Array(
                    mesh.neighbors
                ).buffer
            );

        await pool.query(
            `
            insert into planet_mesh
            (
                planet_id,
                vertices,
                indices,
                neighbors
            )
            values
            (
                $1,$2,$3,$4
            )
            `,
            [
                planetId,
                vertices,
                indices,
                neighbors
            ]
        );
    }

    public async load(
        planetId: string
    ): Promise<PlanetMesh | null> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select *
                from planet_mesh
                where
                    planet_id = $1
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

            cells: [],

            vertices:
                Array.from(
                    new Float32Array(
                        row.vertices.buffer,
                        row.vertices.byteOffset,
                        row.vertices.length / 4
                    )
                ),

            indices:
                Array.from(
                    new Uint32Array(
                        row.indices.buffer,
                        row.indices.byteOffset,
                        row.indices.length / 4
                    )
                ),

            neighbors:
                new Int32Array(
                    row.neighbors.buffer,
                    row.neighbors.byteOffset,
                    row.neighbors.length / 4
                )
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
                from planet_mesh
                where
                    planet_id = $1
                `,
                [
                    planetId
                ]
            );

        return (
            result.rowCount ?? 0
        ) > 0;
    }

    public async delete(
        planetId: string
    ): Promise<void> {

        const pool =
            DatabaseFactory.getPool();

        await pool.query(
            `
            delete from planet_mesh
            where
                planet_id = $1
            `,
            [
                planetId
            ]
        );
    }
}
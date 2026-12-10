import type {
    PlanetMesh
}
from "@archipeligo/shared";

import type {
    IPlanetMeshRepository,
    PlanetMeshGeometry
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
                        this.alignedCopy(
                            row.vertices,
                            "vertices"
                        )
                    )
                ),

            indices:
                Array.from(
                    new Uint32Array(
                        this.alignedCopy(
                            row.indices,
                            "indices"
                        )
                    )
                ),

            neighbors:
                new Int32Array(
                    this.alignedCopy(
                        row.neighbors,
                        "neighbors"
                    )
                )
        };
    }

    //
    // Positions and triangles as typed arrays,
    // without the Array.from conversion or the
    // neighbours column.
    //
    public async loadGeometry(
        planetId: string
    ): Promise<PlanetMeshGeometry | null> {

        const pool =
            DatabaseFactory.getPool();

        const result =
            await pool.query(
                `
                select
                    vertices,
                    indices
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

        const vertices =
            new Float32Array(
                this.alignedCopy(
                    row.vertices,
                    "vertices"
                )
            );

        const indices =
            new Uint32Array(
                this.alignedCopy(
                    row.indices,
                    "indices"
                )
            );

        if (
            vertices.length % 3 !== 0 ||
            indices.length % 3 !== 0
        ) {

            throw new Error(
                `Planet mesh '${planetId}' is malformed: ` +
                `${vertices.length} vertex floats, ` +
                `${indices.length} indices.`
            );
        }

        return {
            vertices,
            indices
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

        return result.rows.length > 0;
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

    //
    // pg can return a bytea Buffer at an
    // offset that is not a multiple of 4,
    // where Float32Array / Uint32Array /
    // Int32Array views throw RangeError.
    // Copy into a fresh, aligned ArrayBuffer.
    //
    private alignedCopy(
        bytes: Buffer,
        column: string
    ): ArrayBuffer {

        if (
            bytes.byteLength % 4 !== 0
        ) {

            throw new Error(
                `planet_mesh.${column} is ${bytes.byteLength} bytes, ` +
                `not a multiple of 4.`
            );
        }

        const copy =
            new ArrayBuffer(
                bytes.byteLength
            );

        new Uint8Array(
            copy
        ).set(
            bytes
        );

        return copy;
    }
}

import {
    PlanetView
}
from "@archipeligo/shared";




import type {
    IPlanetViewRepository
}
from "@/world/repositories/index.js";




import {
    DatabaseFactory
}
from "../DatabaseFactory.js";




export class PostgresPlanetViewRepository
implements IPlanetViewRepository {



    //
    // Triangle indices are persisted as
    // Uint16, so vertex count must fit.
    //
    private static readonly MaximumVertexCount =
        65_535;




    public async save(
        view: PlanetView
    ): Promise<void> {



        this.validate(
            view
        );



        const pool =
            DatabaseFactory.getPool();



        //
        // Wrap the typed arrays' own bytes.
        // No conversion or copy.
        //
        const vertices =
            this.toBuffer(
                view.vertices
            );



        const indices =
            this.toBuffer(
                view.indices
            );



        const vertexRegionIds =
            this.toBuffer(
                view.vertexRegionIds
            );




        await pool.query(
            `
            insert into planet_view
            (
                planet_id,
                vertices,
                indices,
                vertex_region_ids
            )
            values
            (
                $1,
                $2,
                $3,
                $4
            )
            on conflict
            (
                planet_id
            )
            do update
            set
                vertices =
                    excluded.vertices,



                indices =
                    excluded.indices,



                vertex_region_ids =
                    excluded.vertex_region_ids
            `,
            [
                view.planetId,
                vertices,
                indices,
                vertexRegionIds
            ]
        );
    }




    public async load(
        planetId: string
    ): Promise<PlanetView | null> {



        const pool =
            DatabaseFactory.getPool();




        const result =
            await pool.query(
                `
                select
                    planet_id,
                    vertices,
                    indices,
                    vertex_region_ids
                from planet_view
                where
                    planet_id = $1
                `,
                [
                    planetId
                ]
            );




        if (
            result.rows.length ===
                0
        ) {



            return null;
        }




        const row =
            result.rows[
                0
            ];



        const vertexBytes =
            row.vertices as
                Buffer;


        const indexBytes =
            row.indices as
                Buffer;


        const regionIdBytes =
            row.vertex_region_ids as
                Buffer;



        if (
            vertexBytes.byteLength %
                (3 * Float32Array.BYTES_PER_ELEMENT) !==
                0 ||
            indexBytes.byteLength %
                Uint16Array.BYTES_PER_ELEMENT !==
                0
        ) {



            throw new Error(
                `Planet view '${row.planet_id}' has corrupt ` +
                `vertex or index data.`
            );
        }



        //
        // Copy each column into its own
        // ArrayBuffer (a fast byte copy).
        // Node Buffers can sit at any offset
        // in a shared pool, and Float32Array /
        // Uint16Array need aligned offsets.
        //
        const vertices =
            new Float32Array(
                this.toArrayBuffer(
                    vertexBytes
                )
            );



        const indices =
            new Uint16Array(
                this.toArrayBuffer(
                    indexBytes
                )
            );



        const vertexRegionIds =
            new Uint8Array(
                this.toArrayBuffer(
                    regionIdBytes
                )
            );



        //
        // PlanetView's constructor checks that
        // vertex and Region mapping counts match.
        //
        return new PlanetView(
            row.planet_id,
            vertices,
            indices,
            vertexRegionIds
        );
    }




    public async exists(
        planetId: string
    ): Promise<boolean> {



        const pool =
            DatabaseFactory.getPool();




        const result =
            await pool.query(
                `
                select
                    1
                from planet_view
                where
                    planet_id = $1
                `,
                [
                    planetId
                ]
            );




        return result.rows.length >
            0;
    }




    public async delete(
        planetId: string
    ): Promise<void> {



        const pool =
            DatabaseFactory.getPool();




        await pool.query(
            `
            delete from planet_view
            where
                planet_id = $1
            `,
            [
                planetId
            ]
        );
    }




    private validate(
        view: PlanetView
    ): void {



        const vertexCount =
            view.vertices.length /
                3;




        if (
            vertexCount >
                PostgresPlanetViewRepository
                    .MaximumVertexCount
        ) {



            throw new Error(
                `Planet view '${view.planetId}' has ` +
                `${vertexCount} vertices; Uint16 indices ` +
                `support at most ` +
                `${PostgresPlanetViewRepository.MaximumVertexCount}.`
            );
        }




        if (
            view.vertexRegionIds.length !==
                vertexCount
        ) {



            throw new Error(
                `Planet view '${view.planetId}' has ` +
                `${vertexCount} vertices but ` +
                `${view.vertexRegionIds.length} region mappings.`
            );
        }
    }




    private toBuffer(
        array: ArrayBufferView
    ): Buffer {



        return Buffer.from(
            array.buffer,
            array.byteOffset,
            array.byteLength
        );
    }




    private toArrayBuffer(
        bytes: Buffer
    ): ArrayBuffer {



        return bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset +
                bytes.byteLength
        ) as ArrayBuffer;
    }
}

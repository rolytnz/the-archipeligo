import {
    PlanetView
}
from "../types/index.js";



//
// Binary wire format for PlanetView.
//
//  0   uint32  magic ("APV1")
//  4   uint32  vertexCount
//  8   uint32  indexCount
// 12   float32 vertices         [vertexCount × 3]
//  …   uint16  indices          [indexCount]
//  …   uint8   vertexRegionIds  [vertexCount]
//
// Little-endian throughout.
//
// decode() returns typed views over the
// received buffer: no copying.
//
export class PlanetViewCodec {



    public static readonly ContentType =
        "application/octet-stream";



    private static readonly Magic =
        0x31565041;  // "APV1"



    private static readonly HeaderBytes =
        12;



    private static readonly MaximumVertexCount =
        65_535;




    public static encode(
        view: PlanetView
    ): ArrayBuffer {



        this.assertLittleEndian();



        const vertexCount =
            view.vertices.length / 3;



        const indexCount =
            view.indices.length;



        this.validateCounts(
            view.planetId,
            vertexCount,
            indexCount,
            view.vertexRegionIds.length
        );



        const layout =
            this.layout(
                vertexCount,
                indexCount
            );



        const buffer =
            new ArrayBuffer(
                layout.byteLength
            );



        const header =
            new DataView(
                buffer,
                0,
                this.HeaderBytes
            );


        header.setUint32(
            0,
            this.Magic,
            true
        );


        header.setUint32(
            4,
            vertexCount,
            true
        );


        header.setUint32(
            8,
            indexCount,
            true
        );



        new Float32Array(
            buffer,
            layout.verticesOffset,
            vertexCount * 3
        ).set(
            view.vertices
        );



        new Uint16Array(
            buffer,
            layout.indicesOffset,
            indexCount
        ).set(
            view.indices
        );



        new Uint8Array(
            buffer,
            layout.regionIdsOffset,
            vertexCount
        ).set(
            view.vertexRegionIds
        );



        return buffer;
    }




    public static decode(
        planetId: string,
        buffer: ArrayBuffer
    ): PlanetView {



        this.assertLittleEndian();



        if (
            buffer.byteLength <
                this.HeaderBytes
        ) {


            throw new Error(
                `Planet view '${planetId}' payload is too short ` +
                `(${buffer.byteLength} bytes).`
            );
        }



        const header =
            new DataView(
                buffer,
                0,
                this.HeaderBytes
            );



        if (
            header.getUint32(
                0,
                true
            ) !==
                this.Magic
        ) {


            throw new Error(
                `Planet view '${planetId}' payload has an unknown format.`
            );
        }



        const vertexCount =
            header.getUint32(
                4,
                true
            );



        const indexCount =
            header.getUint32(
                8,
                true
            );



        this.validateCounts(
            planetId,
            vertexCount,
            indexCount,
            vertexCount
        );



        const layout =
            this.layout(
                vertexCount,
                indexCount
            );



        if (
            buffer.byteLength !==
                layout.byteLength
        ) {


            throw new Error(
                `Planet view '${planetId}' payload is ${buffer.byteLength} bytes; ` +
                `expected ${layout.byteLength}.`
            );
        }



        const vertices =
            new Float32Array(
                buffer,
                layout.verticesOffset,
                vertexCount * 3
            );



        const indices =
            new Uint16Array(
                buffer,
                layout.indicesOffset,
                indexCount
            );



        const vertexRegionIds =
            new Uint8Array(
                buffer,
                layout.regionIdsOffset,
                vertexCount
            );



        for (
            let i = 0;
            i < indexCount;
            i++
        ) {


            if (
                indices[i]! >=
                    vertexCount
            ) {


                throw new Error(
                    `Planet view '${planetId}' index ${i} ` +
                    `references missing vertex ${indices[i]}.`
                );
            }
        }



        return new PlanetView(
            planetId,
            vertices,
            indices,
            vertexRegionIds
        );
    }




    private static layout(
        vertexCount: number,
        indexCount: number
    ): {
        verticesOffset: number;
        indicesOffset: number;
        regionIdsOffset: number;
        byteLength: number;
    } {


        const verticesOffset =
            this.HeaderBytes;


        const indicesOffset =
            verticesOffset +
            vertexCount * 3 *
                Float32Array.BYTES_PER_ELEMENT;


        const regionIdsOffset =
            indicesOffset +
            indexCount *
                Uint16Array.BYTES_PER_ELEMENT;


        const byteLength =
            regionIdsOffset +
            vertexCount;


        return {
            verticesOffset,
            indicesOffset,
            regionIdsOffset,
            byteLength
        };
    }




    private static validateCounts(
        planetId: string,
        vertexCount: number,
        indexCount: number,
        regionIdCount: number
    ): void {


        if (
            !Number.isInteger(
                vertexCount
            ) ||
            vertexCount <= 0 ||
            vertexCount >
                this.MaximumVertexCount
        ) {


            throw new Error(
                `Planet view '${planetId}' has invalid vertex count ${vertexCount}.`
            );
        }


        if (
            indexCount <= 0 ||
            indexCount % 3 !== 0
        ) {


            throw new Error(
                `Planet view '${planetId}' has invalid index count ${indexCount}.`
            );
        }


        if (
            regionIdCount !==
                vertexCount
        ) {


            throw new Error(
                `Planet view '${planetId}' has ${vertexCount} vertices ` +
                `but ${regionIdCount} region mappings.`
            );
        }
    }




    private static assertLittleEndian(): void {


        const probe =
            new Uint8Array(
                new Uint16Array([
                    1
                ]).buffer
            );


        if (
            probe[0] !== 1
        ) {


            throw new Error(
                "PlanetViewCodec requires a little-endian platform."
            );
        }
    }
}

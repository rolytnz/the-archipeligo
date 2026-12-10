import type {
    ExplorationOverlay
}
from "../types/index.js";



//
// Binary wire format for ExplorationOverlay.
//
//  0   uint32  magic ("AEX1")
//  4   uint32  vertexCount
//  8   uint32  indexCount
// 12   uint32  currentVertex (0xFFFFFFFF = none)
// 16   float32 vertices  [vertexCount × 3]
//  …   uint16  indices   [indexCount]  when vertexCount <= 65,535
//      uint32  indices   [indexCount]  otherwise
//  …   uint8   explored  [vertexCount]  (0 or 1)
//
// Little-endian throughout. The index width
// follows from vertexCount, so it needs no
// flag. Every section starts naturally
// aligned.
//
// decode() returns typed views over the
// received buffer: no copying.
//
export class ExplorationCodec {



    public static readonly ContentType =
        "application/octet-stream";



    private static readonly Magic =
        0x31584541;  // "AEX1"



    private static readonly HeaderBytes =
        16;



    private static readonly NoVertex =
        0xFFFF_FFFF;



    private static readonly MaximumUint16Vertices =
        65_535;



    private static readonly MaximumVertexCount =
        16_777_216;




    public static encode(
        overlay: ExplorationOverlay
    ): ArrayBuffer {



        this.assertLittleEndian();



        const vertexCount =
            overlay.vertices.length / 3;



        const indexCount =
            overlay.indices.length;



        this.validateCounts(
            vertexCount,
            indexCount,
            overlay.explored.length
        );



        this.validateContent(
            vertexCount,
            overlay.indices,
            overlay.explored,
            overlay.currentVertex
        );



        const layout =
            this.layout(
                vertexCount,
                indexCount
            );



        const buffer =
            new ArrayBuffer(
                layout.totalBytes
            );



        const header =
            new Uint32Array(
                buffer,
                0,
                4
            );



        header[0] =
            this.Magic;

        header[1] =
            vertexCount;

        header[2] =
            indexCount;

        header[3] =
            overlay.currentVertex ??
            this.NoVertex;



        new Float32Array(
            buffer,
            this.HeaderBytes,
            vertexCount * 3
        ).set(
            overlay.vertices
        );



        //
        // TypedArray.set converts between
        // widths, so a Uint32 source is fine
        // for a Uint16 section (values were
        // validated above).
        //
        this.indexView(
            buffer,
            layout.indexOffset,
            vertexCount,
            indexCount
        ).set(
            overlay.indices
        );



        new Uint8Array(
            buffer,
            layout.exploredOffset,
            vertexCount
        ).set(
            overlay.explored
        );



        return buffer;
    }




    public static decode(
        buffer: ArrayBuffer
    ): ExplorationOverlay {



        this.assertLittleEndian();



        if (
            buffer.byteLength <
                this.HeaderBytes
        ) {

            throw new Error(
                `ExplorationCodec: payload is ${buffer.byteLength} bytes, ` +
                `shorter than the ${this.HeaderBytes}-byte header.`
            );
        }



        const header =
            new Uint32Array(
                buffer,
                0,
                4
            );



        const magic =
            header[0]!;

        const vertexCount =
            header[1]!;

        const indexCount =
            header[2]!;

        const currentRaw =
            header[3]!;



        if (
            magic !==
                this.Magic
        ) {

            throw new Error(
                `ExplorationCodec: bad magic 0x${magic.toString(
                    16
                )}, expected AEX1.`
            );
        }



        this.validateCounts(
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
                layout.totalBytes
        ) {

            throw new Error(
                `ExplorationCodec: payload is ${buffer.byteLength} bytes, ` +
                `expected ${layout.totalBytes}.`
            );
        }



        const overlay: ExplorationOverlay = {

            vertices:
                new Float32Array(
                    buffer,
                    this.HeaderBytes,
                    vertexCount * 3
                ),

            indices:
                this.indexView(
                    buffer,
                    layout.indexOffset,
                    vertexCount,
                    indexCount
                ),

            explored:
                new Uint8Array(
                    buffer,
                    layout.exploredOffset,
                    vertexCount
                ),

            currentVertex:
                currentRaw ===
                    this.NoVertex
                    ? null
                    : currentRaw
        };



        this.validateContent(
            vertexCount,
            overlay.indices,
            overlay.explored,
            overlay.currentVertex
        );



        return overlay;
    }




    private static indexView(
        buffer: ArrayBuffer,
        offset: number,
        vertexCount: number,
        indexCount: number
    ): Uint16Array | Uint32Array {

        return vertexCount <=
            this.MaximumUint16Vertices
            ? new Uint16Array(
                buffer,
                offset,
                indexCount
            )
            : new Uint32Array(
                buffer,
                offset,
                indexCount
            );
    }




    private static layout(
        vertexCount: number,
        indexCount: number
    ): {
        indexOffset: number;
        exploredOffset: number;
        totalBytes: number;
    } {

        const indexBytes =
            vertexCount <=
                this.MaximumUint16Vertices
                ? 2
                : 4;

        const indexOffset =
            this.HeaderBytes +
            vertexCount * 3 * 4;

        const exploredOffset =
            indexOffset +
            indexCount * indexBytes;

        return {

            indexOffset,

            exploredOffset,

            totalBytes:
                exploredOffset +
                vertexCount
        };
    }




    private static validateCounts(
        vertexCount: number,
        indexCount: number,
        exploredCount: number
    ): void {

        if (
            !Number.isInteger(
                vertexCount
            ) ||
            vertexCount >
                this.MaximumVertexCount
        ) {

            throw new Error(
                `ExplorationCodec: invalid vertex count ${vertexCount}.`
            );
        }

        if (
            indexCount % 3 !==
                0
        ) {

            throw new Error(
                `ExplorationCodec: index count ${indexCount} ` +
                `is not a multiple of 3.`
            );
        }

        if (
            exploredCount !==
                vertexCount
        ) {

            throw new Error(
                `ExplorationCodec: ${exploredCount} explored flags ` +
                `for ${vertexCount} vertices.`
            );
        }
    }




    private static validateContent(
        vertexCount: number,
        indices: ArrayLike<number>,
        explored: Uint8Array,
        currentVertex: number | null
    ): void {

        for (
            let i = 0;
            i < indices.length;
            i++
        ) {

            if (
                indices[i]! >=
                    vertexCount
            ) {

                throw new Error(
                    `ExplorationCodec: index ${indices[i]} at ${i} ` +
                    `is out of range for ${vertexCount} vertices.`
                );
            }
        }

        for (
            let i = 0;
            i < explored.length;
            i++
        ) {

            if (
                explored[i]! >
                    1
            ) {

                throw new Error(
                    `ExplorationCodec: explored flag ${explored[i]} ` +
                    `at ${i} is not 0 or 1.`
                );
            }
        }

        if (
            currentVertex !== null &&
            (
                !Number.isInteger(
                    currentVertex
                ) ||
                currentVertex < 0 ||
                currentVertex >=
                    vertexCount
            )
        ) {

            throw new Error(
                `ExplorationCodec: current vertex ${currentVertex} ` +
                `is out of range for ${vertexCount} vertices.`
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
            probe[0] !==
                1
        ) {

            throw new Error(
                "ExplorationCodec requires a little-endian platform."
            );
        }
    }
}

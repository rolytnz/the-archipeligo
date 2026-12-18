// CellNeighborhoodCodec.ts
// CREATED: 2026-12-02 07:51 NZDT

import {
    WorldPosition
}
from "../models/index.js";

import type {
    Cell,
    CellNeighborhood
}
from "../types/index.js";



//
// Binary wire format for CellNeighborhood.
//
//  0   uint32   magic ("ACN1")
//  4   uint32   adjacentCount
//
//  8   per cell × (1 + adjacentCount):
//        float64  center.bearing
//        float64  center.elevation
//
//  …   uint32   cell ids        [1 + adjacentCount]
//  …   uint8    region ids      [1 + adjacentCount]
//
// The current cell is always first, followed
// by the adjacent cells in order.
//
// Little-endian throughout. Sections are
// ordered widest first so each stays
// naturally aligned.
//
// A typical neighbourhood (current + 6) is
// 155 bytes.
//
export class CellNeighborhoodCodec {



    public static readonly ContentType =
        "application/octet-stream";



    private static readonly Magic =
        0x314E4341;  // "ACN1"



    private static readonly HeaderBytes =
        8;



    private static readonly BytesPerCell =
        16 +
        4 +
        1;



    //
    // Icosphere cells have 5 or 6 neighbours;
    // 12 leaves headroom and bounds a hostile
    // payload.
    //
    private static readonly MaximumAdjacentCount =
        12;




    public static encode(
        neighborhood: CellNeighborhood
    ): ArrayBuffer {



        const cells: Cell[] = [
            neighborhood.current,
            ...neighborhood.adjacent
        ];



        const adjacentCount =
            neighborhood.adjacent.length;



        if (
            adjacentCount >
                this.MaximumAdjacentCount
        ) {

            throw new Error(
                `CellNeighborhoodCodec: ${adjacentCount} adjacent cells ` +
                `exceeds the maximum of ${this.MaximumAdjacentCount}.`
            );
        }



        for (
            const cell
            of cells
        ) {

            this.validate(
                cell
            );
        }



        const cellCount =
            cells.length;



        const layout =
            this.layout(
                cellCount
            );



        const buffer =
            new ArrayBuffer(
                layout.totalBytes
            );



        const data =
            new DataView(
                buffer
            );



        data.setUint32(
            0,
            this.Magic,
            true
        );

        data.setUint32(
            4,
            adjacentCount,
            true
        );



        cells.forEach(
            (
                cell: Cell,
                index: number
            ) => {

                data.setFloat64(
                    this.HeaderBytes +
                    index * 16,
                    cell.center.bearing,
                    true
                );

                data.setFloat64(
                    this.HeaderBytes +
                    index * 16 +
                    8,
                    cell.center.elevation,
                    true
                );

                data.setUint32(
                    layout.idOffset +
                    index * 4,
                    cell.id,
                    true
                );

                data.setUint8(
                    layout.regionOffset +
                    index,
                    cell.regionId
                );
            }
        );



        return buffer;
    }




    public static decode(
        buffer: ArrayBuffer
    ): CellNeighborhood {



        if (
            buffer.byteLength <
                this.HeaderBytes
        ) {

            throw new Error(
                `CellNeighborhoodCodec: payload is ${buffer.byteLength} bytes, ` +
                `shorter than the ${this.HeaderBytes}-byte header.`
            );
        }



        const data =
            new DataView(
                buffer
            );



        const magic =
            data.getUint32(
                0,
                true
            );



        if (
            magic !==
                this.Magic
        ) {

            throw new Error(
                `CellNeighborhoodCodec: bad magic 0x${magic.toString(
                    16
                )}, expected ACN1.`
            );
        }



        const adjacentCount =
            data.getUint32(
                4,
                true
            );



        if (
            adjacentCount >
                this.MaximumAdjacentCount
        ) {

            throw new Error(
                `CellNeighborhoodCodec: ${adjacentCount} adjacent cells ` +
                `exceeds the maximum of ${this.MaximumAdjacentCount}.`
            );
        }



        const cellCount =
            1 +
            adjacentCount;



        const layout =
            this.layout(
                cellCount
            );



        if (
            buffer.byteLength !==
                layout.totalBytes
        ) {

            throw new Error(
                `CellNeighborhoodCodec: payload is ${buffer.byteLength} bytes, ` +
                `expected ${layout.totalBytes}.`
            );
        }



        const cells: Cell[] =
            [];



        for (
            let index = 0;
            index < cellCount;
            index++
        ) {

            const cell: Cell = {

                id:
                    data.getUint32(
                        layout.idOffset +
                        index * 4,
                        true
                    ),

                regionId:
                    data.getUint8(
                        layout.regionOffset +
                        index
                    ),

                center:
                    new WorldPosition(
                        data.getFloat64(
                            this.HeaderBytes +
                            index * 16,
                            true
                        ),
                        data.getFloat64(
                            this.HeaderBytes +
                            index * 16 +
                            8,
                            true
                        )
                    ),
                    seeded:
                        false
            };

            this.validate(
                cell
            );

            cells.push(
                cell
            );
        }



        const [
            current,
            ...adjacent
        ] = cells;



        return {

            current:
                current!,

            adjacent
        };
    }




    private static layout(
        cellCount: number
    ): {
        idOffset: number;
        regionOffset: number;
        totalBytes: number;
    } {

        const idOffset =
            this.HeaderBytes +
            cellCount * 16;

        const regionOffset =
            idOffset +
            cellCount * 4;

        return {

            idOffset,

            regionOffset,

            totalBytes:
                regionOffset +
                cellCount
        };
    }




    private static validate(
        cell: Cell
    ): void {

        if (
            !Number.isInteger(
                cell.id
            ) ||
            cell.id < 0 ||
            cell.id > 0xFFFF_FFFF
        ) {

            throw new Error(
                `CellNeighborhoodCodec: cell id ${cell.id} ` +
                `is not a uint32.`
            );
        }

        if (
            !Number.isInteger(
                cell.regionId
            ) ||
            cell.regionId < 0 ||
            cell.regionId > 255
        ) {

            throw new Error(
                `CellNeighborhoodCodec: cell ${cell.id} region id ` +
                `${cell.regionId} is outside 0–255.`
            );
        }

        if (
            !Number.isFinite(
                cell.center.bearing
            ) ||
            !Number.isFinite(
                cell.center.elevation
            )
        ) {

            throw new Error(
                `CellNeighborhoodCodec: cell ${cell.id} centre ` +
                `is not finite.`
            );
        }
    }
}

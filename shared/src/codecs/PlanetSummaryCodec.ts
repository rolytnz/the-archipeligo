import {
    WorldPosition
}
from "../models/index.js";

import type {
    Planet,
    PlanetSummary,
    Region
}
from "../types/index.js";



//
// Binary wire format for PlanetSummary.
//
//  0   uint32   magic ("APS1")
//  4   uint32   regionCount (array length)
//  8   uint32   planet.regionCount
// 12   uint32   planet.subdivisions
// 16   uint64   planet.seed
// 24   float64  planet.radiusKm
//
// 32   per Region × regionCount:
//        uint64   seed
//        float64  site.bearing
//        float64  site.elevation
//
//  …   per Region × regionCount:
//        float32  climate.temperature
//        float32  climate.moisture
//        float32  geology.volcanism
//        float32  geology.islandDensity
//        float32  activity.ancientActivity
//        float32  activity.anomalyActivity
//
//  …   uint8    region ids [regionCount]
//
//  …   strings, each uint16 byte length +
//      UTF-8 bytes:
//        planet.id
//        planet.name
//        region names [regionCount]
//
// Little-endian throughout. Sections are
// ordered widest first so each stays
// naturally aligned.
//
// Region values (0.0–1.0) travel as float32;
// site positions and radius stay float64.
//
// The payload is small (~8 KB for 96
// Regions), so it is read with a DataView
// rather than typed views.
//
export class PlanetSummaryCodec {



    public static readonly ContentType =
        "application/octet-stream";



    private static readonly Magic =
        0x31535041;  // "APS1"



    private static readonly HeaderBytes =
        32;



    private static readonly WideBytesPerRegion =
        24;



    private static readonly ValueBytesPerRegion =
        24;



    private static readonly MaximumRegionCount =
        256;



    private static readonly MaximumStringBytes =
        65_535;



    private static readonly MaximumUint64 =
        (
            1n << 64n
        ) - 1n;




    public static encode(
        summary: PlanetSummary
    ): ArrayBuffer {



        const {
            planet,
            regions
        } = summary;



        this.validatePlanet(
            planet
        );



        if (
            regions.length >
                this.MaximumRegionCount
        ) {

            throw new Error(
                `PlanetSummaryCodec: ${regions.length} regions ` +
                `exceeds the maximum of ${this.MaximumRegionCount}.`
            );
        }



        const seenIds =
            new Set<number>();



        for (
            const region
            of regions
        ) {

            this.validateRegion(
                region,
                seenIds
            );
        }



        //
        // Encode strings first so the total
        // size is known before allocating.
        //
        const encoder =
            new TextEncoder();



        const strings: Uint8Array[] = [

            this.encodeString(
                encoder,
                planet.id,
                "planet.id"
            ),

            this.encodeString(
                encoder,
                planet.name,
                "planet.name"
            ),

            ...regions.map(
                (
                    region: Region
                ) =>
                    this.encodeString(
                        encoder,
                        region.name,
                        `region ${region.id} name`
                    )
            )
        ];



        const stringBytes =
            strings.reduce(
                (
                    total: number,
                    bytes: Uint8Array
                ) =>
                    total +
                    2 +
                    bytes.length,
                0
            );



        const regionCount =
            regions.length;



        const totalBytes =
            this.HeaderBytes +
            regionCount *
            (
                this.WideBytesPerRegion +
                this.ValueBytesPerRegion +
                1
            ) +
            stringBytes;



        const buffer =
            new ArrayBuffer(
                totalBytes
            );



        const data =
            new DataView(
                buffer
            );



        const bytes =
            new Uint8Array(
                buffer
            );



        //
        // Header.
        //
        data.setUint32(
            0,
            this.Magic,
            true
        );

        data.setUint32(
            4,
            regionCount,
            true
        );

        data.setUint32(
            8,
            planet.regionCount,
            true
        );

        data.setUint32(
            12,
            planet.subdivisions,
            true
        );

        data.setBigUint64(
            16,
            planet.seed,
            true
        );

        data.setFloat64(
            24,
            planet.radiusKm,
            true
        );



        //
        // Wide section.
        //
        let offset =
            this.HeaderBytes;



        for (
            const region
            of regions
        ) {

            data.setBigUint64(
                offset,
                region.seed,
                true
            );

            data.setFloat64(
                offset + 8,
                region.site.bearing,
                true
            );

            data.setFloat64(
                offset + 16,
                region.site.elevation,
                true
            );

            offset +=
                this.WideBytesPerRegion;
        }



        //
        // Value section.
        //
        for (
            const region
            of regions
        ) {

            for (
                const value
                of this.regionValues(
                    region
                )
            ) {

                data.setFloat32(
                    offset,
                    value,
                    true
                );

                offset +=
                    4;
            }
        }



        //
        // Region ids.
        //
        for (
            const region
            of regions
        ) {

            data.setUint8(
                offset,
                region.id
            );

            offset +=
                1;
        }



        //
        // Strings.
        //
        for (
            const encoded
            of strings
        ) {

            data.setUint16(
                offset,
                encoded.length,
                true
            );

            bytes.set(
                encoded,
                offset + 2
            );

            offset +=
                2 +
                encoded.length;
        }



        if (
            offset !==
                totalBytes
        ) {

            throw new Error(
                `PlanetSummaryCodec: wrote ${offset} bytes, ` +
                `expected ${totalBytes}.`
            );
        }



        return buffer;
    }




    public static decode(
        buffer: ArrayBuffer
    ): PlanetSummary {



        if (
            buffer.byteLength <
                this.HeaderBytes
        ) {

            throw new Error(
                `PlanetSummaryCodec: payload is ${buffer.byteLength} bytes, ` +
                `shorter than the ${this.HeaderBytes}-byte header.`
            );
        }



        const data =
            new DataView(
                buffer
            );



        const bytes =
            new Uint8Array(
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
                `PlanetSummaryCodec: bad magic 0x${magic.toString(
                    16
                )}, expected APS1.`
            );
        }



        const regionCount =
            data.getUint32(
                4,
                true
            );



        if (
            regionCount >
                this.MaximumRegionCount
        ) {

            throw new Error(
                `PlanetSummaryCodec: region count ${regionCount} ` +
                `exceeds the maximum of ${this.MaximumRegionCount}.`
            );
        }



        const fixedBytes =
            this.HeaderBytes +
            regionCount *
            (
                this.WideBytesPerRegion +
                this.ValueBytesPerRegion +
                1
            );



        if (
            buffer.byteLength <
                fixedBytes
        ) {

            throw new Error(
                `PlanetSummaryCodec: payload is ${buffer.byteLength} bytes, ` +
                `expected at least ${fixedBytes} for ${regionCount} regions.`
            );
        }



        const wideOffset =
            this.HeaderBytes;



        const valueOffset =
            wideOffset +
            regionCount *
            this.WideBytesPerRegion;



        const idOffset =
            valueOffset +
            regionCount *
            this.ValueBytesPerRegion;



        //
        // Strings.
        //
        const decoder =
            new TextDecoder(
                "utf-8",
                {
                    fatal:
                        true
                }
            );



        let offset =
            idOffset +
            regionCount;



        const readString =
            (
                label: string
            ): string => {

                if (
                    offset + 2 >
                        buffer.byteLength
                ) {

                    throw new Error(
                        `PlanetSummaryCodec: truncated before ${label}.`
                    );
                }

                const length =
                    data.getUint16(
                        offset,
                        true
                    );

                const start =
                    offset + 2;

                const end =
                    start + length;

                if (
                    end >
                        buffer.byteLength
                ) {

                    throw new Error(
                        `PlanetSummaryCodec: truncated inside ${label}.`
                    );
                }

                offset =
                    end;

                return decoder.decode(
                    bytes.subarray(
                        start,
                        end
                    )
                );
            };



        const planet: Planet = {

            id:
                readString(
                    "planet.id"
                ),

            name:
                readString(
                    "planet.name"
                ),

            seed:
                data.getBigUint64(
                    16,
                    true
                ),

            radiusKm:
                data.getFloat64(
                    24,
                    true
                ),

            subdivisions:
                data.getUint32(
                    12,
                    true
                ),

            regionCount:
                data.getUint32(
                    8,
                    true
                )
        };



        const regions: Region[] =
            [];



        const seenIds =
            new Set<number>();



        for (
            let i = 0;
            i < regionCount;
            i++
        ) {

            const wide =
                wideOffset +
                i *
                this.WideBytesPerRegion;

            const values =
                valueOffset +
                i *
                this.ValueBytesPerRegion;

            const value =
                (
                    index: number
                ): number =>
                    data.getFloat32(
                        values +
                        index * 4,
                        true
                    );

            const id =
                data.getUint8(
                    idOffset + i
                );

            if (
                seenIds.has(
                    id
                )
            ) {

                throw new Error(
                    `PlanetSummaryCodec: duplicate region id ${id}.`
                );
            }

            seenIds.add(
                id
            );

            regions.push({

                id,

                name:
                    readString(
                        `region ${id} name`
                    ),

                seed:
                    data.getBigUint64(
                        wide,
                        true
                    ),

                site:
                    new WorldPosition(
                        data.getFloat64(
                            wide + 8,
                            true
                        ),
                        data.getFloat64(
                            wide + 16,
                            true
                        )
                    ),

                climate: {

                    temperature:
                        value(
                            0
                        ),

                    moisture:
                        value(
                            1
                        )
                },

                geology: {

                    volcanism:
                        value(
                            2
                        ),

                    islandDensity:
                        value(
                            3
                        )
                },

                activity: {

                    ancientActivity:
                        value(
                            4
                        ),

                    anomalyActivity:
                        value(
                            5
                        )
                }
            });
        }



        if (
            offset !==
                buffer.byteLength
        ) {

            throw new Error(
                `PlanetSummaryCodec: ${buffer.byteLength - offset} ` +
                `unexpected trailing bytes.`
            );
        }



        return {
            planet,
            regions
        };
    }




    private static regionValues(
        region: Region
    ): number[] {

        return [
            region.climate.temperature,
            region.climate.moisture,
            region.geology.volcanism,
            region.geology.islandDensity,
            region.activity.ancientActivity,
            region.activity.anomalyActivity
        ];
    }




    private static validatePlanet(
        planet: Planet
    ): void {

        this.assertUint32(
            planet.regionCount,
            "planet.regionCount"
        );

        this.assertUint32(
            planet.subdivisions,
            "planet.subdivisions"
        );

        this.assertUint64(
            planet.seed,
            "planet.seed"
        );

        this.assertFinite(
            planet.radiusKm,
            "planet.radiusKm"
        );
    }




    private static validateRegion(
        region: Region,
        seenIds: Set<number>
    ): void {

        if (
            !Number.isInteger(
                region.id
            ) ||
            region.id < 0 ||
            region.id > 255
        ) {

            throw new Error(
                `PlanetSummaryCodec: region id ${region.id} ` +
                `is outside 0–255.`
            );
        }

        if (
            seenIds.has(
                region.id
            )
        ) {

            throw new Error(
                `PlanetSummaryCodec: duplicate region id ${region.id}.`
            );
        }

        seenIds.add(
            region.id
        );

        this.assertUint64(
            region.seed,
            `region ${region.id} seed`
        );

        this.assertFinite(
            region.site.bearing,
            `region ${region.id} site.bearing`
        );

        this.assertFinite(
            region.site.elevation,
            `region ${region.id} site.elevation`
        );

        for (
            const value
            of this.regionValues(
                region
            )
        ) {

            this.assertFinite(
                value,
                `region ${region.id} values`
            );
        }
    }




    private static encodeString(
        encoder: TextEncoder,
        value: string,
        label: string
    ): Uint8Array {

        const encoded =
            encoder.encode(
                value
            );

        if (
            encoded.length >
                this.MaximumStringBytes
        ) {

            throw new Error(
                `PlanetSummaryCodec: ${label} is ${encoded.length} bytes, ` +
                `maximum ${this.MaximumStringBytes}.`
            );
        }

        return encoded;
    }




    private static assertUint32(
        value: number,
        label: string
    ): void {

        if (
            !Number.isInteger(
                value
            ) ||
            value < 0 ||
            value > 0xFFFF_FFFF
        ) {

            throw new Error(
                `PlanetSummaryCodec: ${label} (${value}) ` +
                `is not a uint32.`
            );
        }
    }




    private static assertUint64(
        value: bigint,
        label: string
    ): void {

        if (
            value < 0n ||
            value > this.MaximumUint64
        ) {

            throw new Error(
                `PlanetSummaryCodec: ${label} (${value}) ` +
                `is outside 0 to 2^64 − 1.`
            );
        }
    }




    private static assertFinite(
        value: number,
        label: string
    ): void {

        if (
            !Number.isFinite(
                value
            )
        ) {

            throw new Error(
                `PlanetSummaryCodec: ${label} is not a finite number.`
            );
        }
    }
}

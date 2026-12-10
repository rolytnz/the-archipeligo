import {
    WorldPosition
}
from "../models/index.js";

import {
    type Game,
    validateCarrierLoadout
}
from "../types/index.js";

import {
    CarrierLoadoutCodec
}
from "./index.js";



//
// Binary wire format for Game.
//
//  0   uint32   magic ("AGM1")
//  4   uint32   currentCellId
//  8   uint32   exploredCells byte length
// 12   uint32   reserved (0), keeps the
//               float64 section aligned
// 16   float64  playerPosition.bearing
// 24   float64  playerPosition.elevation
// 32   float64  playerHeading
// 40 uint8 exploredCells [length]
//
// 40 + exploredBytes
// carrier loadout
// 38 bytes fixed length
//
// … strings, each uint16 byte length +
// UTF-8 bytes:
//
// planetId
// playerId
//
// Little-endian throughout.
//
// The explored-cells bitmap is optional:
//
//   Server → client (load, create): full
//   bitmap, ~82 KB for sd8.
//
//   Client → server (save, transition):
//   length 0. The server owns the bitmap
//   and marks the current cell itself, so
//   uploads are ~90 bytes.
//
// decode() copies the bitmap, so the result
// does not pin the received buffer.
//
export class GameCodec {



    public static readonly ContentType =
        "application/octet-stream";



    private static readonly Magic =
        0x314D4741;  // "AGM1"



    private static readonly HeaderBytes =
        40;



    private static readonly MaximumStringBytes =
        65_535;



    //
    // 16,777,216 cells: far beyond sd8
    // (655,362), but bounds a hostile payload.
    //
    private static readonly MaximumExploredBytes =
        2_097_152;




    public static encode(
        game: Game
    ): ArrayBuffer {



        this.validate(
            game
        );



        const encoder =
            new TextEncoder();



        const planetId =
            this.encodeString(
                encoder,
                game.planetId,
                "planetId"
            );



        const playerId =
            this.encodeString(
                encoder,
                game.playerId,
                "playerId"
            );



        const exploredBytes =
            game.exploredCells.length;

        const loadoutBytes =
            CarrierLoadoutCodec.encode(
                game.carrierLoadout,
            );    

        const totalBytes =
            this.HeaderBytes +
            exploredBytes +
            loadoutBytes.length +
            2 +
            planetId.length +
            2 +
            playerId.length;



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



        data.setUint32(
            0,
            this.Magic,
            true
        );

        data.setUint32(
            4,
            game.currentCellId,
            true
        );

        data.setUint32(
            8,
            exploredBytes,
            true
        );

        data.setUint32(
            12,
            0,
            true
        );

        data.setFloat64(
            16,
            game.playerPosition.bearing,
            true
        );

        data.setFloat64(
            24,
            game.playerPosition.elevation,
            true
        );

        data.setFloat64(
            32,
            game.playerHeading,
            true
        );



        bytes.set(
            game.exploredCells,
            this.HeaderBytes
        );


        let offset =
            this.HeaderBytes +
            exploredBytes;

        bytes.set(
            loadoutBytes,
            offset,
        );

        offset +=
            loadoutBytes.length;

        for (
            const encoded
            of [
                planetId,
                playerId
            ]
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



        return buffer;
    }




    public static decode(
        buffer: ArrayBuffer
    ): Game {



        if (
            buffer.byteLength <
                this.HeaderBytes
        ) {

            throw new Error(
                `GameCodec: payload is ${buffer.byteLength} bytes, ` +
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
                `GameCodec: bad magic 0x${magic.toString(
                    16
                )}, expected AGM1.`
            );
        }



        const exploredBytes =
            data.getUint32(
                8,
                true
            );



        if (
            exploredBytes >
                this.MaximumExploredBytes ||
            this.HeaderBytes +
                exploredBytes >
                buffer.byteLength
        ) {

            throw new Error(
                `GameCodec: explored bitmap of ${exploredBytes} bytes ` +
                `does not fit a ${buffer.byteLength}-byte payload.`
            );
        }



        const decoder =
            new TextDecoder(
                "utf-8",
                {
                    fatal:
                        true
                }
            );



        let offset =
            this.HeaderBytes +
            exploredBytes;

        const loadoutLength =
            CarrierLoadoutCodec.EncodedBytes

        if (
            offset + loadoutLength >
            buffer.byteLength
        ) {

            throw new Error(
                `GameCodec: truncated carrier loadout.`,
            );

        }

        const carrierLoadout =
            CarrierLoadoutCodec.decode(
                bytes.slice(
                    offset,
                    offset + loadoutLength,
                ),
            );

        offset +=
            loadoutLength;

        const readString =
            (
                label: string
            ): string => {

                if (
                    offset + 2 >
                        buffer.byteLength
                ) {

                    throw new Error(
                        `GameCodec: truncated before ${label}.`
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
                        `GameCodec: truncated inside ${label}.`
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



        const planetId =
            readString(
                "planetId"
            );



        const playerId =
            readString(
                "playerId"
            );



        if (
            offset !==
                buffer.byteLength
        ) {

            throw new Error(
                `GameCodec: ${buffer.byteLength - offset} ` +
                `unexpected trailing bytes.`
            );
        }



        const game: Game = {

            planetId,

            playerId,

            playerPosition:
                new WorldPosition(
                    data.getFloat64(
                        16,
                        true
                    ),
                    data.getFloat64(
                        24,
                        true
                    )
                ),

            playerHeading:
                data.getFloat64(
                    32,
                    true
                ),

            currentCellId:
                data.getUint32(
                    4,
                    true
                ),

            carrierLoadout,

            exploredCells:
                bytes.slice(
                    this.HeaderBytes,
                    this.HeaderBytes +
                    exploredBytes
                )
        };



        this.validate(
            game
        );



        return game;
    }




    private static validate(
        game: Game
    ): void {

        if (
            !Number.isInteger(
                game.currentCellId
            ) ||
            game.currentCellId < 0 ||
            game.currentCellId > 0xFFFF_FFFF
        ) {

            throw new Error(
                `GameCodec: currentCellId ${game.currentCellId} ` +
                `is not a uint32.`
            );
        }

        for (
            const [
                label,
                value
            ]
            of [
                [
                    "playerPosition.bearing",
                    game.playerPosition.bearing
                ],
                [
                    "playerPosition.elevation",
                    game.playerPosition.elevation
                ],
                [
                    "playerHeading",
                    game.playerHeading
                ]
            ] as const
        ) {

            if (
                !Number.isFinite(
                    value
                )
            ) {

                throw new Error(
                    `GameCodec: ${label} is not a finite number.`
                );
            }
        }

        if (
            game.exploredCells.length >
                this.MaximumExploredBytes
        ) {

            throw new Error(
                `GameCodec: explored bitmap is ` +
                `${game.exploredCells.length} bytes, ` +
                `maximum ${this.MaximumExploredBytes}.`
            );
        }

        const loadoutErrors =
            validateCarrierLoadout(
                game.carrierLoadout,
            );

        if (
            loadoutErrors.length > 0
        ) {

            throw new Error(
                `GameCodec: invalid carrier loadout: ${loadoutErrors[0]}`,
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
                `GameCodec: ${label} is ${encoded.length} bytes, ` +
                `maximum ${this.MaximumStringBytes}.`
            );
        }

        return encoded;
    }
}

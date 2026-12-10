// CarrierLoadoutCodec.ts

// created: 2026-12-08 06:55 NZDT

import {

    CARRIER_SECTION_COUNT,
    SMALL_HARDPOINT_COUNT,

    type CarrierLoadout,

}
from "../types/CarrierLoadout.js";

import {

    largeEquipmentToId,
    smallEquipmentToId,

    idToLargeEquipment,
    idToSmallEquipment,

}
from "../types/CarrierEquipment.js";

export class CarrierLoadoutCodec {

    private static readonly SlotCount =
        CARRIER_SECTION_COUNT +
        SMALL_HARDPOINT_COUNT;

    private static readonly BytesPerSlot =
        2;

    public static readonly EncodedBytes =
        this.SlotCount *
        this.BytesPerSlot;

    public static encode(
        loadout: CarrierLoadout,
    ): Uint8Array {

        const bytes =
            new Uint8Array(
                this.EncodedBytes,
            );

        const view =
            new DataView(
                bytes.buffer,
            );

        let offset =
            0;

        for (
            let i = 0;
            i < CARRIER_SECTION_COUNT;
            i++
        ) {

            view.setUint16(
                offset,
                largeEquipmentToId(
                    loadout.sections[i] ?? null,
                ),
                true,
            );

            offset +=
                2;

        }

        for (
            let i = 0;
            i < SMALL_HARDPOINT_COUNT;
            i++
        ) {

            view.setUint16(
                offset,
                smallEquipmentToId(
                    loadout.smallHardpoints[i] ?? null,
                ),
                true,
            );

            offset +=
                2;

        }

        return bytes;

    }

    public static decode(
        bytes: Uint8Array,
    ): CarrierLoadout {

        if (
            bytes.length !==
            this.EncodedBytes
        ) {

            throw new Error(
                `CarrierLoadoutCodec: expected ${this.EncodedBytes} bytes, got ${bytes.length}.`,
            );

        }

        const view =
            new DataView(
                bytes.buffer,
                bytes.byteOffset,
                bytes.byteLength,
            );

        let offset =
            0;

        const sections:
            (ReturnType<typeof idToLargeEquipment>)[] =
            [];

        const smallHardpoints:
            (ReturnType<typeof idToSmallEquipment>)[] =
            [];

        for (
            let i = 0;
            i < CARRIER_SECTION_COUNT;
            i++
        ) {

            const equipmentId =
                view.getUint16(
                    offset,
                    true,
                );

            sections.push(
                idToLargeEquipment(
                    equipmentId,
                ),
            );

            offset +=
                2;

        }

        for (
            let i = 0;
            i < SMALL_HARDPOINT_COUNT;
            i++
        ) {

            const equipmentId =
                view.getUint16(
                    offset,
                    true,
                );

            smallHardpoints.push(
                idToSmallEquipment(
                    equipmentId,
                ),
            );

            offset +=
                2;

        }

        return {

            sections,

            smallHardpoints,

        };

    }

}
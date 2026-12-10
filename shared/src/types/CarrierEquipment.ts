// carrierequipment.ts

// created: 2026-12-07 08:45 NZDT

/**
 * The Archipelago — Carrier equipment definitions.
 *
 * Defines all carrier equipment, display metadata,
 * wire-format identifiers, and conversion helpers.
 *
 * No Babylon dependencies.
 */

export const LARGE_EQUIPMENT =
[
    "command",
    "longRangeScanner",
    "railgun",
    "artillery",
] as const;

export type LargeEquipment =
    (typeof LARGE_EQUIPMENT)[number];

export const SMALL_EQUIPMENT =
[
    "pointDefence",
    "antiAir",
    "beacon",
    "sensor",
    "smallTurret",
] as const;

export type SmallEquipment =
    (typeof SMALL_EQUIPMENT)[number];

export type CarrierEquipment =
    LargeEquipment |
    SmallEquipment;

export enum EquipmentId {

    None = 0,

    Command = 1,
    LongRangeScanner = 2,
    Railgun = 3,
    Artillery = 4,

    PointDefence = 100,
    AntiAir = 101,
    Beacon = 102,
    Sensor = 103,
    SmallTurret = 104,

}

export interface EquipmentInfo {

    name:
        string;

    blurb:
        string;

}

export const EQUIPMENT_INFO:
    Record<CarrierEquipment, EquipmentInfo> =
{ 
    //1
    command: {
        name: "Command module",
        blurb: "Bridge and fleet control. Exactly one, on any deck section.",
    },
    
    //2
    longRangeScanner: {
        name: "Long-range scanner",
        blurb: "Rotating array that extends detection range.",
    },

    //3
    railgun: {
        name: "Railgun",
        blurb: "Long-range kinetic weapon on a turning mount.",
    },

    //4
    artillery: {
        name: "Artillery",
        blurb: "Twin-barrel heavy turret for shore bombardment.",
    },

    //100
    pointDefence: {
        name: "Point defence",
        blurb: "Close-in guns against missiles and drones.",
    },

    //101
    antiAir: {
        name: "Anti-air",
        blurb: "Twin cannon for air targets.",
    },

    //102
    beacon: {
        name: "Beacon",
        blurb: "Signal mast for navigation and drone relay.",
    },

    //103
    sensor: {
        name: "Sensor",
        blurb: "Radome for local detection.",
    },

    //104
    smallTurret: {
        name: "Small turret",
        blurb: "General-purpose deck gun.",
    },
};

export const OPEN_DECK_INFO:
    EquipmentInfo =
{
    name: "Open deck",
    blurb: "Both lifts usable: +2 drone bays.",
};

export const EMPTY_MOUNT_INFO:
    EquipmentInfo =
{
    name: "Empty",
    blurb: "Nothing fitted.",
};

const EQUIPMENT_TO_ID:
    Record<CarrierEquipment, EquipmentId> =
{
    command: EquipmentId.Command,
    longRangeScanner: EquipmentId.LongRangeScanner,
    railgun: EquipmentId.Railgun,
    artillery: EquipmentId.Artillery,

    pointDefence: EquipmentId.PointDefence,
    antiAir: EquipmentId.AntiAir,
    beacon: EquipmentId.Beacon,
    sensor: EquipmentId.Sensor,
    smallTurret: EquipmentId.SmallTurret,
};

const ID_TO_LARGE:
    Record<number, LargeEquipment | null> =
{
    [EquipmentId.None]: null,

    [EquipmentId.Command]: "command",
    [EquipmentId.LongRangeScanner]: "longRangeScanner",
    [EquipmentId.Railgun]: "railgun",
    [EquipmentId.Artillery]: "artillery",
};

const ID_TO_SMALL:
    Record<number, SmallEquipment | null> =
{
    [EquipmentId.None]: null,

    [EquipmentId.PointDefence]: "pointDefence",
    [EquipmentId.AntiAir]: "antiAir",
    [EquipmentId.Beacon]: "beacon",
    [EquipmentId.Sensor]: "sensor",
    [EquipmentId.SmallTurret]: "smallTurret",
};

export function largeEquipmentToId(
    equipment: LargeEquipment | null,
): number {

    if (equipment === null) {

        return EquipmentId.None;

    }

    return EQUIPMENT_TO_ID[equipment];

}

export function smallEquipmentToId(
    equipment: SmallEquipment | null,
): number {

    if (equipment === null) {

        return EquipmentId.None;

    }

    return EQUIPMENT_TO_ID[equipment];

}

export function idToLargeEquipment(
    id: number,
): LargeEquipment | null {

    const equipment =
        ID_TO_LARGE[id];

    if (equipment === undefined) {

        throw new Error(
            `Unknown large equipment id '${id}'.`,
        );

    }

    return equipment;

}

export function idToSmallEquipment(
    id: number,
): SmallEquipment | null {

    const equipment =
        ID_TO_SMALL[id];

    if (equipment === undefined) {

        throw new Error(
            `Unknown small equipment id '${id}'.`,
        );

    }

    return equipment;

}

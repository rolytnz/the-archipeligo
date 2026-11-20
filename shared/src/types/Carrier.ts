import type {
    WorldPosition
}
from "@archipeligo/shared";

export type CarrierLocation =
    "bow" |
    "mid-forward" |
    "forward-port" |
    "forward-starboard" |
    "mid" |
    "midships-port" |
    "midships-starboard" |
    "mid-stern" |
    "aft-port" |
    "aft-starboard" |
    "stern" |
    "deck" |
    "internal";


export type CarrierEquipmentSize =
    "small" |
    "medium" |
    "large";


export type CarrierArmourType =
    "standard" |
    "composite" |
    "reactive" |
    "ablative";


export type CarrierWeaponType =
    "artillery" |
    "missile" |
    "railgun" |
    "laser" |
    "drone-launcher";


export type CarrierDefenceType =
    "point-defence" |
    "countermeasure" |
    "electronic-warfare" |
    "shield";


export type CarrierSystemType =
    "radar" |
    "sonar" |
    "communications" |
    "drone-control" |
    "repair" |
    "medical" |
    "sensor";


export interface CarrierEquipmentSlot {

    id:
        string;

    location:
        CarrierLocation;

    size:
        CarrierEquipmentSize;
}


export interface CarrierArmour {

    id:
        string;

    type:
        CarrierArmourType;

    location:
        CarrierLocation;

    level:
        number;
}


export interface CarrierWeapon {

    id:
        string;

    type:
        CarrierWeaponType;

    slotId:
        string;

    level:
        number;
}


export interface CarrierDefence {

    id:
        string;

    type:
        CarrierDefenceType;

    slotId:
        string;

    level:
        number;
}


export interface CarrierSystem {

    id:
        string;

    type:
        CarrierSystemType;

    slotId:
        string;

    level:
        number;
}

export interface CarrierConfiguration {

    propulsionLevel:
        number;

    manoeuvringLevel:
        number;

    hydrofoilLevel:
        number;

    reactorLevel:
        number;

    intakeLevel:
        number;

    storageLevel:
        number;

    armour:
        CarrierArmour[];

    weapons:
        CarrierWeapon[];

    defences:
        CarrierDefence[];

    systems:
        CarrierSystem[];
}

export interface CarrierState {

    position:
        WorldPosition;

    heading:
        number;

    speedKmH:
        number;
    
    lateralSpeedKmH:
        number;
}

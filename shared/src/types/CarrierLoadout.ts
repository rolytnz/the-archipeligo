// carrierLoadout.ts
// created: 2026-12-03 07:45 NZDT

/**
 * The Archipelago — Carrier loadout rules.
 * Pure data and rules, no Babylon, so it can live in shared/ and run on server and client.
 *
 * Deck layout, bow to stern:
 *   fore section | deck sections 0–4 (45 m each, 0 = forward-most) | aft section
 *
 * - Each deck section has one LARGE hardpoint on the centreline and two 15 m x 15 m
 *   drone lifts (starboard and port).
 * - Large equipment on a section covers both of that section's lifts.
 * - Exactly one command module; at least one section must stay open for drones.
 * - One active drone per uncovered lift, so drone capacity = 2 x open sections.
 * - 14 SMALL hardpoints: fore pair, one pair per deck section (deck-edge sponsons), aft pair.
 * - Loadout never changes speed or handling, only what the carrier can deploy.
 *
 * Editing: placeLarge / placeSmall / moveSlot only ever return valid loadouts, so a
 * configurator built on them can show every step live. Each refusal carries a
 * player-facing reason.
 */

import {
    type LargeEquipment,
    type SmallEquipment,
    type EquipmentInfo,
    LARGE_EQUIPMENT,
    SMALL_EQUIPMENT,
    EQUIPMENT_INFO,
    OPEN_DECK_INFO,
    EMPTY_MOUNT_INFO
}
from "./index.js";

export const CARRIER_SECTION_COUNT = 5;
export const LIFTS_PER_SECTION = 2;
export const CARRIER_LIFT_COUNT = CARRIER_SECTION_COUNT * LIFTS_PER_SECTION;
export const SMALL_HARDPOINT_COUNT = 2 + CARRIER_SECTION_COUNT * 2 + 2;

export type CarrierSide = "starboard" | "port";

export interface CarrierLoadout {
  /** One entry per deck section, index 0 = forward-most. null = open deck (both lifts usable). */
  readonly sections: readonly (LargeEquipment | null)[];
  /** One entry per small hardpoint, ordered as smallHardpointSlot() describes. null = empty mount. */
  readonly smallHardpoints: readonly (SmallEquipment | null)[];
}

export interface SmallHardpointSlot {
  zone: "fore" | "section" | "aft";
  /** Deck section index for zone "section", otherwise null. */
  section: number | null;
  side: CarrierSide;
}

/** Small hardpoint order: fore (stbd, port), section 0 (stbd, port) … section 4, aft (stbd, port). */
export function smallHardpointSlot(index: number): SmallHardpointSlot {
  const side: CarrierSide = index % 2 === 0 ? "starboard" : "port";
  if (index < 2) return { zone: "fore", section: null, side };
  if (index >= SMALL_HARDPOINT_COUNT - 2) return { zone: "aft", section: null, side };
  return { zone: "section", section: Math.floor((index - 2) / 2), side };
}

/** Lift order: section 0 (stbd, port), section 1 (stbd, port) … section 4. */
export function liftIndex(section: number, side: CarrierSide): number {
  return section * LIFTS_PER_SECTION + (side === "starboard" ? 0 : 1);
}

export function openSections(loadout: CarrierLoadout): number[] {
  const open: number[] = [];
  loadout.sections.forEach((eq, i) => {
    if (eq === null) open.push(i);
  });
  return open;
}

/** Indices of the lifts drones can use (those not covered by large equipment). */
export function activeLifts(loadout: CarrierLoadout): number[] {
  return openSections(loadout).flatMap((s) => [liftIndex(s, "starboard"), liftIndex(s, "port")]);
}

export function droneCapacity(loadout: CarrierLoadout): number {
  return openSections(loadout).length * LIFTS_PER_SECTION;
}

/** Returns a list of problems; an empty list means the loadout is valid. */
export function validateCarrierLoadout(loadout: CarrierLoadout): string[] {
  const errors: string[] = [];
  const { sections, smallHardpoints } = loadout;

  if (sections.length !== CARRIER_SECTION_COUNT) {
    errors.push(`Expected ${CARRIER_SECTION_COUNT} deck sections, got ${sections.length}.`);
  }
  sections.forEach((eq, i) => {
    if (eq !== null && !LARGE_EQUIPMENT.includes(eq)) errors.push(`Section ${i}: unknown large equipment "${eq}".`);
  });
  const commandCount = sections.filter((eq) => eq === "command").length;
  if (commandCount !== 1) errors.push(`Exactly one command module is required, found ${commandCount}.`);
  if (!sections.some((eq) => eq === null)) errors.push("At least one deck section must stay open for drones.");

  if (smallHardpoints.length !== SMALL_HARDPOINT_COUNT) {
    errors.push(`Expected ${SMALL_HARDPOINT_COUNT} small hardpoints, got ${smallHardpoints.length}.`);
  }
  smallHardpoints.forEach((eq, i) => {
    if (eq !== null && !SMALL_EQUIPMENT.includes(eq)) errors.push(`Small hardpoint ${i}: unknown equipment "${eq}".`);
  });

  return errors;
}

/** Command module in section 3, everything else open: 8 active drones. */
export const DEFAULT_CARRIER_LOADOUT: CarrierLoadout = {
  sections: [null, null, null, "command", null],
  smallHardpoints: [
    null, null, // fore
    null, null, // section 0
    null, null, // section 1
    null, null, // section 2
    null, null, // section 3
    null, null, // section 4
    null, null, // aft
  ],
};

export function createDefaultCarrierLoadout():
    CarrierLoadout {

    return {

        sections:
            [...DEFAULT_CARRIER_LOADOUT.sections],

        smallHardpoints:
            [...DEFAULT_CARRIER_LOADOUT.smallHardpoints],

    };

}

// =====================================================================
// SLOTS
// =====================================================================

/** A place on the deck that can hold equipment. */
export type LoadoutSlot =
  | { kind: "section"; index: number }
  | { kind: "small"; index: number };

export function sameSlot(a: LoadoutSlot | null, b: LoadoutSlot | null): boolean {
  return a !== null && b !== null && a.kind === b.kind && a.index === b.index;
}

/** The other side of a small hardpoint pair (starboard <-> port). */
export function mirrorHardpoint(index: number): number {
  return index ^ 1;
}

/** Player-facing slot name, 1-based: "Section 2", "Section 3 port mount", "Fore starboard mount". */
export function slotLabel(slot: LoadoutSlot): string {
  if (slot.kind === "section") return `Section ${slot.index + 1}`;
  const hp = smallHardpointSlot(slot.index);
  const side = hp.side === "starboard" ? "starboard" : "port";
  if (hp.zone === "fore") return `Fore ${side} mount`;
  if (hp.zone === "aft") return `Aft ${side} mount`;
  return `Section ${(hp.section ?? 0) + 1} ${side} mount`;
}

export function slotContents(loadout: CarrierLoadout, slot: LoadoutSlot): LargeEquipment | SmallEquipment | null {
  return slot.kind === "section" ? loadout.sections[slot.index] ?? null : loadout.smallHardpoints[slot.index] ?? null;
}

// =====================================================================
// EDITING  (pure; every successful result is a valid loadout)
// =====================================================================

/** Optional cap on how many of each item can be fitted (e.g. what the player owns). Missing = no cap. */
export type EquipmentLimits = Partial<Record<LargeEquipment | SmallEquipment, number>>;

export type LoadoutEdit =
  | { ok: true; loadout: CarrierLoadout }
  | { ok: false; reason: string };

export interface PlacementOption<T> {
  /** null = open deck / empty mount. */
  equipment: T | null;
  info: EquipmentInfo;
  /** True when this is what the slot already holds. */
  current: boolean;
  allowed: boolean;
  /** Why it is not allowed (player-facing). */
  reason: string | null;
}

const fail = (reason: string): LoadoutEdit => ({ ok: false, reason });

const countOf = <T>(items: readonly (T | null)[], item: T, skip: number[] = []) =>
  items.reduce((n, x, i) => (x === item && !skip.includes(i) ? n + 1 : n), 0);

const finish = (loadout: CarrierLoadout): LoadoutEdit => {
  const errors = validateCarrierLoadout(loadout);
  return errors.length > 0 ? fail(errors[0]) : { ok: true, loadout };
};

/**
 * Put large equipment (or open deck, null) on a section.
 * Placing the command module MOVES it here: whatever was on this section swaps to its old place.
 */
export function placeLarge(
  loadout: CarrierLoadout,
  section: number,
  equipment: LargeEquipment | null,
  limits: EquipmentLimits = {},
): LoadoutEdit {
  if (section < 0 || section >= CARRIER_SECTION_COUNT) return fail(`There is no section ${section + 1}.`);
  const sections = [...loadout.sections];
  const existing = sections[section];
  if (existing === equipment) return { ok: true, loadout };

  if (equipment === "command") {
    const from = sections.indexOf("command");
    if (from >= 0) sections[from] = existing;
    sections[section] = "command";
    return finish({ sections, smallHardpoints: loadout.smallHardpoints });
  }
  if (existing === "command") {
    return fail("The command module can't be removed. Drag it to another section, or place it there.");
  }
  if (equipment !== null) {
    const cap = limits[equipment];
    if (cap !== undefined && countOf(sections, equipment, [section]) >= cap) {
      return fail(`No ${EQUIPMENT_INFO[equipment].name.toLowerCase()} available (${cap} fitted).`);
    }
    if (existing === null && openSections(loadout).length <= 1) {
      return fail("At least one deck section must stay open for drones.");
    }
  }
  sections[section] = equipment;
  return finish({ sections, smallHardpoints: loadout.smallHardpoints });
}

/** Fit a small hardpoint (null = empty). With mirror, the matching mount on the other side gets the same. */
export function placeSmall(
  loadout: CarrierLoadout,
  index: number,
  equipment: SmallEquipment | null,
  limits: EquipmentLimits = {},
  mirror = false,
): LoadoutEdit {
  if (index < 0 || index >= SMALL_HARDPOINT_COUNT) return fail(`There is no hardpoint ${index + 1}.`);
  const targets = mirror ? [index, mirrorHardpoint(index)] : [index];
  const small = [...loadout.smallHardpoints];
  if (targets.every((i) => small[i] === equipment)) return { ok: true, loadout };
  if (equipment !== null) {
    const cap = limits[equipment];
    if (cap !== undefined && countOf(small, equipment, targets) + targets.length > cap) {
      const name = EQUIPMENT_INFO[equipment].name.toLowerCase();
      return fail(mirror ? `Not enough ${name} units for a pair (${cap} available).` : `No ${name} available (${cap} fitted).`);
    }
  }
  targets.forEach((i) => (small[i] = equipment));
  return finish({ sections: loadout.sections, smallHardpoints: small });
}

/**
 * Swap the contents of two slots of the same kind (drag and drop).
 * With mirror, small hardpoint pairs move together.
 */
export function moveSlot(loadout: CarrierLoadout, from: LoadoutSlot, to: LoadoutSlot, mirror = false): LoadoutEdit {
  if (from.kind !== to.kind) return fail("Large equipment goes on deck sections; small equipment goes on mounts.");
  if (sameSlot(from, to)) return { ok: true, loadout };
  if (from.kind === "section") {
    const sections = [...loadout.sections];
    [sections[from.index], sections[to.index]] = [sections[to.index], sections[from.index]];
    return finish({ sections, smallHardpoints: loadout.smallHardpoints });
  }
  const small = [...loadout.smallHardpoints];
  const pairs: [number, number][] = [[from.index, to.index]];
  const fromPartner = mirrorHardpoint(from.index);
  // move the pair too, unless the drag is just across to the partner mount
  if (mirror && fromPartner !== to.index) pairs.push([fromPartner, mirrorHardpoint(to.index)]);
  for (const [a, b] of pairs) [small[a], small[b]] = [small[b], small[a]];
  return finish({ sections: loadout.sections, smallHardpoints: small });
}

/** Everything that could go in a section, with why not where it can't. */
export function largeOptions(
  loadout: CarrierLoadout,
  section: number,
  limits: EquipmentLimits = {},
): PlacementOption<LargeEquipment>[] {
  return ([null, ...LARGE_EQUIPMENT] as (LargeEquipment | null)[]).map((eq) => {
    const r = placeLarge(loadout, section, eq, limits);
    return {
      equipment: eq,
      info: eq === null ? OPEN_DECK_INFO : EQUIPMENT_INFO[eq],
      current: loadout.sections[section] === eq,
      allowed: r.ok,
      reason: r.ok ? null : r.reason,
    };
  });
}

/** Everything that could go on a small hardpoint, with why not where it can't. */
export function smallOptions(
  loadout: CarrierLoadout,
  index: number,
  limits: EquipmentLimits = {},
  mirror = false,
): PlacementOption<SmallEquipment>[] {
  return ([null, ...SMALL_EQUIPMENT] as (SmallEquipment | null)[]).map((eq) => {
    const r = placeSmall(loadout, index, eq, limits, mirror);
    return {
      equipment: eq,
      info: eq === null ? EMPTY_MOUNT_INFO : EQUIPMENT_INFO[eq],
      current: loadout.smallHardpoints[index] === eq,
      allowed: r.ok,
      reason: r.ok ? null : r.reason,
    };
  });
}

export interface LoadoutSummary {
  droneBays: number;
  openSections: number[];
  /** How many of each item is fitted (only items present). */
  fitted: Partial<Record<LargeEquipment | SmallEquipment, number>>;
}

export function loadoutSummary(loadout: CarrierLoadout): LoadoutSummary {
  const fitted: LoadoutSummary["fitted"] = {};
  for (const eq of [...loadout.sections, ...loadout.smallHardpoints]) {
    if (eq !== null) fitted[eq] = (fitted[eq] ?? 0) + 1;
  }
  return { droneBays: droneCapacity(loadout), openSections: openSections(loadout), fitted };
}

export function loadoutsEqual(a: CarrierLoadout, b: CarrierLoadout): boolean {
  return (
    a.sections.length === b.sections.length &&
    a.smallHardpoints.length === b.smallHardpoints.length &&
    a.sections.every((x, i) => x === b.sections[i]) &&
    a.smallHardpoints.every((x, i) => x === b.smallHardpoints[i])
  );
}

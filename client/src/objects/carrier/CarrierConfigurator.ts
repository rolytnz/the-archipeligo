// CarrierConfigurator.ts
// CREATED: 2026-12-03 07:55 NZDT

/**
 * The Archipelago — Carrier configurator (client side, Babylon.js).
 *
 * Lets the player refit a carrier by pointing at the ship itself:
 *   - hover a deck section or small mount to highlight it
 *   - click to select it, then pick equipment from options() (your UI draws the list)
 *   - drag fitted equipment onto another section/mount to swap them
 *   - undo / redo / revert, then commit() and send the loadout to the server
 *
 * Every step goes through the pure rules in CarrierLoadout (shared/src/types, imported via
 * @archipeligo/shared), so the draft is always a valid loadout and the carrier shows it live.
 *
 * This module owns only what has to live in the 3D scene: picking slots on the ship, the
 * highlight slabs, the draft and its history. It draws no UI. The DOM panel is
 * CarrierRefitPanel (client/src/ui), which drives this through the API below and feeds it the
 * highlight colours from CSS via setHighlightTheme(), so light/dark/contrast modes carry
 * through to the 3D highlights.
 *
 * Usage:
 *   const config = createCarrierConfigurator(scene, carrier, { camera, limits });
 *   CarrierRefitPanel.initialize();
 *   CarrierRefitPanel.onCommit((loadout) => sendToServer(loadout));
 *   CarrierRefitPanel.show(config);
 *   config.place("railgun");            // on the selected slot; returns null or a reason (the panel does this)
 */
import {
  type Mesh,
  type Scene,
  type TransformNode,
  Color3,
  MeshBuilder,
  PointerEventTypes,
  StandardMaterial,
} from "@babylonjs/core";

import {
  type CarrierLoadout,
  type EquipmentLimits,
  type LargeEquipment,
  type LoadoutEdit,
  type LoadoutSlot,
  type LoadoutSummary,
  type PlacementOption,
  type SmallEquipment,
  CARRIER_SECTION_COUNT,
  SMALL_HARDPOINT_COUNT,
  largeOptions,
  loadoutSummary,
  loadoutsEqual,
  moveSlot,
  placeLarge,
  placeSmall,
  sameSlot,
  slotContents,
  smallOptions,
  validateCarrierLoadout,
} from "@archipeligo/shared";

import {
  type Carrier,
  CARRIER_DIMS,
} from "./Carrier.js";

/** Anything with attach/detach control, e.g. an ArcRotateCamera. Detached while dragging. */
export interface ConfiguratorCamera {
  attachControl(noPreventDefault?: boolean): void;
  detachControl(): void;
}

export interface CarrierConfiguratorOptions {
  /** Detached while the player drags equipment so the view doesn't orbit. */
  camera?: ConfiguratorCamera;
  /** Caps on what can be fitted (e.g. the player's inventory). Default: no caps. */
  limits?: EquipmentLimits;
  /** Small mounts are fitted in starboard/port pairs. Default true. */
  mirrorSmall?: boolean;
  /** Start enabled (highlights and picking active). Default true. */
  enabled?: boolean;
}

export interface CarrierConfigState {
  draft: CarrierLoadout;
  committed: CarrierLoadout;
  selected: LoadoutSlot | null;
  hovered: LoadoutSlot | null;
  /** Draft differs from the committed loadout. */
  dirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  summary: LoadoutSummary;
  /** Reason the last action was refused, cleared by the next successful one. */
  lastError: string | null;
}

export type SlotOption = PlacementOption<LargeEquipment> | PlacementOption<SmallEquipment>;

/** Highlight colours (any #rrggbb) and an opacity multiplier. CarrierRefitPanel reads these from CSS. */
export interface RefitHighlightTheme {
  hover: string;
  selected: string;
  dropOk: string;
  dropBad: string;
  /** Multiplies every highlight's opacity. ~1 normal, 1.5–2 for high contrast. */
  strength: number;
}

export const DEFAULT_REFIT_HIGHLIGHT_THEME: RefitHighlightTheme = {
  hover: "#ffffff",
  selected: "#26e6ff",
  dropOk: "#4dff66",
  dropBad: "#ff4033",
  strength: 1,
};

export interface CarrierConfigurator {
  readonly state: CarrierConfigState;
  enabled: boolean;
  mirrorSmall: boolean;
  select(slot: LoadoutSlot | null): void;
  /** Options for a slot (default: the selected one), each with allowed/reason. */
  options(slot?: LoadoutSlot | null): SlotOption[];
  /** Fit equipment (null = clear) on a slot (default: the selected one). Returns null or the refusal reason. */
  place(equipment: LargeEquipment | SmallEquipment | null, slot?: LoadoutSlot | null): string | null;
  /** Swap two slots' contents (what drag and drop does). Returns null or the refusal reason. */
  move(from: LoadoutSlot, to: LoadoutSlot): string | null;
  undo(): boolean;
  redo(): boolean;
  /** Throw away the draft and go back to the committed loadout. */
  revert(): void;
  /** Accept the draft. Returns it for saving/sending. */
  commit(): CarrierLoadout;
  /** Replace both draft and committed (e.g. the server's copy). Returns rule errors; [] = loaded. */
  load(loadout: CarrierLoadout): string[];
  setLimits(limits: EquipmentLimits): void;
  /** Recolour the 3D highlights (e.g. on a light/dark/contrast theme change). Missing keys keep their value. */
  setHighlightTheme(theme: Partial<RefitHighlightTheme>): void;
  /** The node a slot's equipment sits on, for anchoring UI (project its absolute position). */
  slotNode(slot: LoadoutSlot): TransformNode;
  onChange(listener: (state: CarrierConfigState) => void): () => void;
  dispose(): void;
}

type Look = "none" | "hover" | "selected" | "dragFrom" | "dropOk" | "dropBad";

interface SlotVisual {
  slot: LoadoutSlot;
  pick: Mesh;
  highlight: Mesh;
}

const DRAG_START_PX = 6;

export function createCarrierConfigurator(
  scene: Scene,
  carrier: Carrier,
  opts: CarrierConfiguratorOptions = {},
): CarrierConfigurator {
  const D = CARRIER_DIMS;
  let limits: EquipmentLimits = { ...(opts.limits ?? {}) };
  let mirrorSmall = opts.mirrorSmall ?? true;
  let enabled = opts.enabled ?? true;

  // ---------- draft + history ----------
  let committed: CarrierLoadout = carrier.loadout;
  let draft: CarrierLoadout = carrier.loadout;
  const undoStack: CarrierLoadout[] = [];
  const redoStack: CarrierLoadout[] = [];
  let selected: LoadoutSlot | null = null;
  let hovered: LoadoutSlot | null = null;
  let lastError: string | null = null;
  const listeners = new Set<(s: CarrierConfigState) => void>();

  const getState = (): CarrierConfigState => ({
    draft,
    committed,
    selected,
    hovered,
    dirty: !loadoutsEqual(draft, committed),
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    summary: loadoutSummary(draft),
    lastError,
  });
  
  const emit = () => {
    refreshLooks();
    const s = getState();
    listeners.forEach((l) => l(s));
  };

  /** Show a loadout on the carrier. Rules already passed, so this cannot fail. */
  const show = (loadout: CarrierLoadout) => {
    draft = loadout;
    carrier.applyLoadout(loadout);
  };

  const applyEdit = (edit: LoadoutEdit): string | null => {
    if (!edit.ok) {
      lastError = edit.reason;
      emit();
      return edit.reason;
    }
    lastError = null;
    if (!loadoutsEqual(edit.loadout, draft)) {
      undoStack.push(draft);
      redoStack.length = 0;
      show(edit.loadout);
    }
    emit();
    return null;
  };

  // ---------- materials ----------
  const lookMat = (name: string) => {
    const m = new StandardMaterial(`carrierConfig_${name}`, scene);
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = Color3.Black();
    m.disableLighting = true;
    m.alpha = 0;
    m.backFaceCulling = false;
    return m;
  };
  const LOOKS: Record<Exclude<Look, "none">, StandardMaterial> = {
    hover: lookMat("hover"),
    selected: lookMat("selected"),
    dragFrom: lookMat("dragFrom"),
    dropOk: lookMat("dropOk"),
    dropBad: lookMat("dropBad"),
  };
  /** Base opacity per look, before theme strength. */
  const LOOK_ALPHA: Record<Exclude<Look, "none">, number> = {
    hover: 0.18,
    selected: 0.35,
    dragFrom: 0.2,
    dropOk: 0.4,
    dropBad: 0.4,
  };
  let theme: RefitHighlightTheme = { ...DEFAULT_REFIT_HIGHLIGHT_THEME };
  const HEX = /^#[0-9a-f]{6}$/i;
  const paint = () => {
    const colour: Record<Exclude<Look, "none">, string> = {
      hover: theme.hover,
      selected: theme.selected,
      dragFrom: theme.selected,
      dropOk: theme.dropOk,
      dropBad: theme.dropBad,
    };
    for (const look of Object.keys(LOOKS) as Exclude<Look, "none">[]) {
      const hex = HEX.test(colour[look]) ? colour[look] : DEFAULT_REFIT_HIGHLIGHT_THEME[look === "dragFrom" ? "selected" : look];
      LOOKS[look].emissiveColor = Color3.FromHexString(hex);
      LOOKS[look].alpha = Math.min(0.9, LOOK_ALPHA[look] * Math.max(0, theme.strength));
    }
  };
  paint();
  const pickMat = lookMat("pick");

  // ---------- slot meshes: an invisible pick volume + a flat highlight slab ----------
  const visuals: SlotVisual[] = [];
  const secLen = D.sections.length;

  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    const slot: LoadoutSlot = { kind: "section", index: i };
    const parent = carrier.sections[i];
    // tall enough to catch clicks on the equipment standing on the section
    const pick = MeshBuilder.CreateBox(`carrierConfig_secPick${i}`, { width: 34, height: 14, depth: secLen - 1 }, scene);
    pick.position.y = 7;
    const highlight = MeshBuilder.CreateBox(`carrierConfig_secHL${i}`, { width: 35, height: 1.2, depth: secLen - 2 }, scene);
    highlight.position.y = 0.6;
    visuals.push({ slot, pick, highlight });
    for (const m of [pick, highlight]) {
      m.parent = parent!;
    }
  }
  for (let k = 0; k < SMALL_HARDPOINT_COUNT; k++) {
    const slot: LoadoutSlot = { kind: "small", index: k };
    const parent = carrier.smallHardpoints[k];
    const pick = MeshBuilder.CreateCylinder(`carrierConfig_hpPick${k}`, { diameter: 6, height: 8, tessellation: 8 }, scene);
    pick.position.y = 3.5;
    const highlight = MeshBuilder.CreateCylinder(`carrierConfig_hpHL${k}`, { diameter: 5, height: 1, tessellation: 16 }, scene);
    highlight.position.y = 0.2;
    visuals.push({ slot, pick, highlight });
    for (const m of [pick, highlight]) {
      m.parent = parent!;
    }
  }
  for (const vis of visuals) {
    vis.pick.material = pickMat;
    vis.pick.isVisible = false; // picked through our own predicate, never drawn
    vis.pick.metadata = { carrierSlot: vis.slot };
    vis.highlight.isPickable = false;
    vis.highlight.setEnabled(false);
  }

  // ---------- highlight state ----------
  let dragFrom: LoadoutSlot | null = null;
  let dropOn: LoadoutSlot | null = null;

  const refreshLooks = () => {
    for (const vis of visuals) {
      let look: Look = "none";
      if (enabled) {
        if (dragFrom) {
          if (sameSlot(vis.slot, dropOn)) look = dropOn!.kind === dragFrom.kind ? "dropOk" : "dropBad";
          else if (sameSlot(vis.slot, dragFrom)) look = "dragFrom";
        } else if (sameSlot(vis.slot, selected)) look = "selected";
        else if (sameSlot(vis.slot, hovered)) look = "hover";
      }
      vis.highlight.setEnabled(look !== "none");
      if (look !== "none") vis.highlight.material = LOOKS[look];
    }
  };

  // ---------- pointer: hover, click to select, drag to swap ----------
  const pickSlot = (): LoadoutSlot | null => {
    const hit = scene.pick(
      scene.pointerX,
      scene.pointerY,
      (m) => m.metadata?.carrierSlot !== undefined && m.isEnabled(),
    );
    return hit?.hit && hit.pickedMesh ? (hit.pickedMesh.metadata.carrierSlot as LoadoutSlot) : null;
  };

  let down: { x: number; y: number; slot: LoadoutSlot | null } | null = null;
  let cameraDetached = false;

  const releaseCamera = () => {
    if (cameraDetached) opts.camera?.attachControl(true);
    cameraDetached = false;
  };

  const pointerObserver = scene.onPointerObservable.add((info) => {
    if (!enabled) return;
    const ev = info.event as PointerEvent;
    switch (info.type) {
      case PointerEventTypes.POINTERDOWN: {
        if (ev.button !== 0) return;
        const slot = pickSlot();
        down = { x: scene.pointerX, y: scene.pointerY, slot };
        // grabbing fitted equipment: stop the camera orbiting so the drag moves the equipment
        if (slot && slotContents(draft, slot) !== null && opts.camera) {
          opts.camera.detachControl();
          cameraDetached = true;
        }
        return;
      }
      case PointerEventTypes.POINTERMOVE: {
        if (down?.slot && !dragFrom && cameraDetached) {
          const moved = Math.hypot(scene.pointerX - down.x, scene.pointerY - down.y);
          if (moved > DRAG_START_PX) dragFrom = down.slot;
        }
        const slot = pickSlot();
        if (dragFrom) {
          if (!sameSlot(slot, dropOn)) {
            dropOn = slot;
            refreshLooks();
          }
        } else if (!sameSlot(slot, hovered) && !(slot === null && hovered === null)) {
          hovered = slot;
          emit();
        }
        return;
      }
      case PointerEventTypes.POINTERUP: {
        if (ev.button !== 0) return;
        if (dragFrom) {
          const from = dragFrom;
          const to = dropOn;
          dragFrom = null;
          dropOn = null;
          if (to && !sameSlot(from, to)) {
            selected = to;
            if (applyEdit(moveSlot(draft, from, to, mirrorSmall)) !== null) selected = from;
          } else emit();
        } else if (down && Math.hypot(scene.pointerX - down.x, scene.pointerY - down.y) <= DRAG_START_PX) {
          selected = pickSlot(); // clicking open water clears the selection
          lastError = null;
          emit();
        }
        down = null;
        releaseCamera();
        return;
      }
    }
  });

  // ---------- API ----------
  const options = (slot: LoadoutSlot | null = selected): SlotOption[] => {
    if (!slot) return [];
    return slot.kind === "section"
      ? largeOptions(draft, slot.index, limits)
      : smallOptions(draft, slot.index, limits, mirrorSmall);
  };

  const place = (equipment: LargeEquipment | SmallEquipment | null, slot: LoadoutSlot | null = selected) => {
    if (!slot) return applyEdit({ ok: false, reason: "Select a deck section or mount first." });
    return slot.kind === "section"
      ? applyEdit(placeLarge(draft, slot.index, equipment as LargeEquipment | null, limits))
      : applyEdit(placeSmall(draft, slot.index, equipment as SmallEquipment | null, limits, mirrorSmall));
  };

  const step = (from: CarrierLoadout[], to: CarrierLoadout[]) => {
    const next = from.pop();
    if (!next) return false;
    to.push(draft);
    show(next);
    lastError = null;
    emit();
    return true;
  };

  const api: CarrierConfigurator = {
    get state() {
      return getState();
    },
    get enabled() {
      return enabled;
    },
    set enabled(on: boolean) {
      enabled = on;
      for (const vis of visuals) vis.pick.setEnabled(on);
      if (!on) {
        hovered = null;
        dragFrom = null;
        dropOn = null;
        down = null;
        releaseCamera();
      }
      emit();
    },
    get mirrorSmall() {
      return mirrorSmall;
    },
    set mirrorSmall(on: boolean) {
      mirrorSmall = on;
      emit();
    },
    select(slot) {
      selected = slot;
      lastError = null;
      emit();
    },
    options,
    place,
    move: (from, to) => applyEdit(moveSlot(draft, from, to, mirrorSmall)),
    undo: () => step(undoStack, redoStack),
    redo: () => step(redoStack, undoStack),
    revert() {
      if (loadoutsEqual(draft, committed)) return;
      undoStack.push(draft);
      redoStack.length = 0;
      show(committed);
      lastError = null;
      emit();
    },
    commit() {
      committed = draft;
      emit();
      return committed;
    },
    load(loadout) {
      const errors = validateCarrierLoadout(loadout);
      if (errors.length > 0) return errors;
      const copy = { sections: [...loadout.sections], smallHardpoints: [...loadout.smallHardpoints] };
      committed = copy;
      undoStack.length = 0;
      redoStack.length = 0;
      show(copy);
      lastError = null;
      emit();
      return [];
    },
    setLimits(next) {
      limits = { ...next };
      emit();
    },
    setHighlightTheme(next) {
      theme = { ...theme, ...next };
      paint();
    },
    slotNode(slot: LoadoutSlot): TransformNode {
        const node =
            slot.kind === "section"
                ? carrier.sections[slot.index]
                : carrier.smallHardpoints[slot.index];

        if (!node) {
            throw new Error(
                `Invalid loadout slot ${slot.kind}[${slot.index}]`,
            );
        }

        return node;
    },


    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      scene.onPointerObservable.remove(pointerObserver);
      releaseCamera();
      for (const vis of visuals) {
        vis.pick.dispose();
        vis.highlight.dispose();
      }
      Object.values(LOOKS).forEach((m) => m.dispose());
      pickMat.dispose();
      listeners.clear();
    },
  };

  api.enabled = enabled;
  return api;
}

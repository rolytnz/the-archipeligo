// carrier.ts
// CREATED: 2026-12-03 07:45 NZDT

/**
 * The Archipelago — Carrier (built from Babylon.js primitives)
 *
 * Scale: 1 unit = 1 metre. Hull length 250 m, deck beam 38 m, ~79 m across the outriggers.
 * Axes:  +Z = bow, -Z = stern, +Y = up, +X = starboard. Origin = waterline, midships.
 * Foilborne: hull bottom ~14 m above the water, flight deck 36 m above the water.
 * Pontoons ride with their centreline on the waterline; foils pass through them at that level.
 * Hullborne (under ~50 km/h): ship settles 17 m, bow dock sill sits 3 m above the water.
 *
 * Deck layout, bow to stern (see CarrierLoadout.ts for the rules):
 *   fore section (12.5 m) | deck sections 0–4 (45 m each) | aft section (12.5 m)
 *   Each deck section: one large hardpoint on the centreline + two 15 m drone lifts.
 *   14 small hardpoints: fore pair, one deck-edge sponson pair per section, aft pair.
 *
 * Usage:
 *   const carrier = createCarrier(scene, { loadout });
 *   carrier.applyLoadout(newLoadout);   // returns [] when applied, else the rule errors
 *   carrier.setLift(4, 1);              // 0 = deck level, 1 = lowered (open lifts only)
 *   carrier.setSectionAim(1, Math.PI);  // turn a section's weapon/scanner (radians, 0 = bow)
 *   carrier.setHardpointAim(2, 0.5);    // turn a small hardpoint's mount
 *   carrier.setDoorOpen(1);             // 0 = closed, 1 = ramp down
 *   carrier.setRideHeight(0);           // 1 = foilborne, 0 = hullborne
 */
import {
  type Scene,
  Color3,
  Mesh,
  MeshBuilder,
  Quaternion,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

import {
  type CarrierLoadout,
  type LargeEquipment,
  type SmallEquipment,
  CARRIER_SECTION_COUNT,
  DEFAULT_CARRIER_LOADOUT,
  SMALL_HARDPOINT_COUNT,
  validateCarrierLoadout,
} from "@archipeligo/shared";

export interface CarrierOptions {
  /** Deck configuration. Default DEFAULT_CARRIER_LOADOUT (command module in section 3). */
  loadout?: CarrierLoadout;
  /** 0 = closed, 1 = fully lowered ramp. Default 0. */
  doorOpen?: number;
  /** 1 = foilborne, 0 = hullborne. Default 1. */
  rideHeight?: number;
  /** Merge static parts per material for fewer draw calls. Default true. */
  mergeStatic?: boolean;
}

export interface Carrier {
  root: TransformNode;
  bowDoor: TransformNode;
  /** One node per deck section, at deck level on the centreline (large hardpoint). */
  sections: TransformNode[];
  /** Ten lift platforms, ordered section 0 (stbd, port) … section 4. */
  lifts: TransformNode[];
  /** Fourteen small hardpoint mounts, ordered as smallHardpointSlot() describes. */
  smallHardpoints: TransformNode[];
  /** The loadout currently shown. */
  readonly loadout: CarrierLoadout;
  /** Rebuilds deck equipment. Returns [] when applied; otherwise the rule errors and nothing changes. */
  applyLoadout(loadout: CarrierLoadout): string[];
  /** Lowers a lift (0–1). Returns false, and keeps it at deck level, if equipment covers it. */
  setLift(index: number, t: number): boolean;
  setSectionAim(section: number, yaw: number): void;
  setHardpointAim(index: number, yaw: number): void;
  setDoorOpen(t: number): void;
  setRideHeight(t: number): void;
  dispose(): void;
}

/** Key dimensions, in metres. Tweak these to reshape the ship. */
export const CARRIER_DIMS = {
  length: 250,
  deckBeam: 38,
  deckTopY: 36,
  deckThickness: 1.5,
  keelY: 14,
  chine: { x: 14, y: 22 },
  keelHalfWidth: 8,
  pontoonX: 36,
  /** Pontoon centreline height: on the waterline. */
  pontoonY: 0,
  pontoonDiameter: 7,
  /** How far the ship settles when hullborne. Leaves the dock sill 3 m above the water. */
  hullborneDrop: 17,
  dock: { halfWidth: 8, sillY: 20, topY: 30 },
  /** Five equal deck sections; section 0 is forward-most. */
  sections: { length: 45, firstCentreZ: 90 },
  /** Drone lifts: square, two per section, centred this far either side of the centreline. */
  lift: { size: 15, centreX: 8.5, travel: 5.5, wellDepth: 6 },
  /** Small hardpoints on deck-edge sponsons sit at this half-width. */
  sponsonX: 20.5,
} as const;

export function createCarrier(scene: Scene, opts: CarrierOptions = {}): Carrier {
  const D = CARRIER_DIMS;
  const L2 = D.length / 2; // 125
  const B2 = D.deckBeam / 2; // 19
  const deckY = D.deckTopY;
  const deckT = D.deckThickness;

  // ---------- materials ----------
  const mat = (name: string, r: number, g: number, b: number, emissive = 0, spec = 0.15) => {
    const m = new StandardMaterial(`carrier_${name}`, scene);
    m.diffuseColor = new Color3(r, g, b);
    m.specularColor = new Color3(spec, spec, spec);
    if (emissive > 0) m.emissiveColor = new Color3(r * emissive, g * emissive, b * emissive);
    return m;
  };
  const M = {
    hullLight: mat("hullLight", 0.7, 0.72, 0.75, 0, 0.25),
    hullMid: mat("hullMid", 0.5, 0.52, 0.56, 0, 0.2),
    gunmetal: mat("gunmetal", 0.26, 0.28, 0.31, 0, 0.3),
    deck: mat("deck", 0.31, 0.3, 0.27, 0, 0.05),
    deckDark: mat("deckDark", 0.22, 0.22, 0.21, 0, 0.05),
    yellow: mat("yellow", 0.9, 0.68, 0.12, 0.25),
    cyan: mat("cyan", 0.15, 0.9, 1.0, 1.0),
    window: mat("window", 0.05, 0.2, 0.25, 0.6, 0.8),
    interior: mat("interior", 0.06, 0.07, 0.08, 0, 0),
    interiorLight: mat("interiorLight", 0.9, 0.85, 0.6, 1.0),
    radome: mat("radome", 0.92, 0.93, 0.95, 0.1, 0.5),
  };

  // ---------- hierarchy ----------
  const root = new TransformNode("carrier", scene);
  const staticNode = new TransformNode("carrier_static", scene);
  staticNode.parent = root;
  const bowDoor = new TransformNode("carrier_bowDoorHinge", scene);
  bowDoor.parent = root;

  const staticMeshes: Mesh[] = [];
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  const adopt = <T extends Mesh>(m: T, material: StandardMaterial, parent: TransformNode) => {
    m.material = material;
    m.parent = parent;
    if (parent === staticNode) staticMeshes.push(m);
    return m;
  };

  /** Orient a node so its local X/Y/Z axes match the given axes (z = x × y). */
  const orient = (m: TransformNode, x: Vector3, y: Vector3) => {
    const z = Vector3.Cross(x, y);
    m.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(x, y, z);
  };

  /** Axis-aligned box from min/max corners (in the parent's space). */
  const box = (name: string, min: Vector3, max: Vector3, material: StandardMaterial, parent: TransformNode = staticNode) => {
    const m = MeshBuilder.CreateBox(
      `carrier_${name}`,
      { width: max.x - min.x, height: max.y - min.y, depth: max.z - min.z },
      scene,
    );
    m.position = min.add(max).scale(0.5);
    return adopt(m, material, parent);
  };

  /** Mirror helper: build for starboard (+1) and port (-1). */
  const both = (fn: (s: number) => void) => {
    fn(1);
    fn(-1);
  };

  /**
   * Box spanning a→b (local Z). Local Y follows `up` (made orthogonal), sized `h`; local X sized `w`.
   * `shift` moves the box along its local X (e.g. to sit flush on a surface).
   */
  const beam = (
    name: string, a: Vector3, b: Vector3, w: number, h: number, up: Vector3,
    material: StandardMaterial, parent: TransformNode = staticNode, shift = 0,
  ) => {
    const dir = b.subtract(a);
    const len = dir.length();
    const z = dir.scale(1 / len);
    const y = up.subtract(z.scale(Vector3.Dot(up, z))).normalize();
    const x = Vector3.Cross(y, z);
    const m = MeshBuilder.CreateBox(`carrier_${name}`, { width: w, height: h, depth: len }, scene);
    orient(m, x, y);
    m.position = a.add(b).scale(0.5).add(x.scale(shift));
    return adopt(m, material, parent);
  };

  /** Cylinder/cone along a→b. dTop is the diameter at b. */
  const tube = (
    name: string, a: Vector3, b: Vector3, dBottom: number, dTop: number, tess: number,
    material: StandardMaterial, parent: TransformNode = staticNode,
  ) => {
    const dir = b.subtract(a);
    const len = dir.length();
    const y = dir.scale(1 / len);
    const ref = Math.abs(y.y) > 0.9 ? v(1, 0, 0) : v(0, 1, 0);
    const x = Vector3.Cross(ref, y).normalize();
    const m = MeshBuilder.CreateCylinder(
      `carrier_${name}`,
      { height: len, diameterBottom: dBottom, diameterTop: dTop, tessellation: tess },
      scene,
    );
    orient(m, x, y);
    m.position = a.add(b).scale(0.5);
    return adopt(m, material, parent);
  };

  const sphere = (name: string, c: Vector3, d: number, material: StandardMaterial, parent: TransformNode = staticNode) => {
    const m = MeshBuilder.CreateSphere(`carrier_${name}`, { diameter: d, segments: 12 }, scene);
    m.position = c;
    return adopt(m, material, parent);
  };

  /** Flat painted ring (landing circle) lying on a surface. */
  const ring = (name: string, c: Vector3, d: number, thickness: number, material: StandardMaterial, parent: TransformNode = staticNode) => {
    const m = MeshBuilder.CreateTorus(`carrier_${name}`, { diameter: d, thickness, tessellation: 32 }, scene);
    m.scaling = v(1, 0.05, 1);
    m.position = c;
    return adopt(m, material, parent);
  };

  // ---------- deck layout ----------
  const SEC = D.sections;
  const sectionZ = (i: number) => SEC.firstCentreZ - i * SEC.length; // 90, 45, 0, -45, -90
  const LF = D.lift;
  const liftHalf = LF.size / 2; // 7.5
  const liftInner = LF.centreX - liftHalf; // 1
  const liftOuter = LF.centreX + liftHalf; // 16
  const wellFloorY = deckY - deckT - LF.wellDepth; // 28.5

  // =====================================================================
  // HULL  (faceted V-section: keel -> chine -> deck edge)
  // =====================================================================
  const hullAft = -L2 + 4; // -121
  const hullFwd = 100; // bow module starts here
  const keelW = D.keelHalfWidth;
  const ch = D.chine;

  // core stops below the lift wells
  box("hullCore", v(-keelW, D.keelY, hullAft), v(keelW, wellFloorY - 0.3, hullFwd), M.gunmetal);
  box("keelPlate", v(-keelW, D.keelY - 0.6, hullAft), v(keelW, D.keelY + 0.4, hullFwd), M.gunmetal);

  both((s) => {
    // lower slab: keel edge -> chine
    const lb = v(s * keelW, D.keelY, 0), lt = v(s * ch.x, ch.y, 0);
    const lUp = lt.subtract(lb);
    const lMid = lb.add(lt).scale(0.5);
    beam(`lowerSide${s}`, v(lMid.x, lMid.y, hullAft), v(lMid.x, lMid.y, hullFwd), 1.6, lUp.length(), lUp, M.gunmetal);

    // upper slab: chine -> deck edge
    const ub = v(s * ch.x, ch.y, 0), ut = v(s * B2, deckY - 1, 0);
    const uUp = ut.subtract(ub);
    const uMid = ub.add(ut).scale(0.5);
    beam(`upperSide${s}`, v(uMid.x, uMid.y, hullAft), v(uMid.x, uMid.y, hullFwd), 1.6, uUp.length(), uUp, M.hullMid);

    // points on the upper slab's centre plane, and its outward normal
    const nrm = Vector3.Cross(uUp.normalize(), v(0, 0, 1)).scale(s);
    const onSlab = (y: number, z: number, out: number) =>
      v(s * (ch.x + ((y - ch.y) * (B2 - ch.x)) / (deckY - 1 - ch.y)), y, z).add(nrm.scale(out));

    // light armour sweep: rises toward the stern (signature angled panel)
    beam(`sweep${s}`, onSlab(31, 98, 1.2), onSlab(31, -60, 1.2), 1.0, 6, uUp, M.hullLight);
    beam(`sweepAft${s}`, onSlab(31, -60, 1.2), onSlab(32.5, hullAft, 1.2), 1.0, 4, uUp, M.hullLight);

    // recessed hangar side opening + cyan light line
    beam(`hangarOpening${s}`, onSlab(27, 40, 0.75), onSlab(27, -20, 0.75), 0.6, 5, uUp, M.interior);
    beam(`hangarLight${s}`, onSlab(24.2, 40, 0.9), onSlab(24.2, -20, 0.9), 0.5, 0.35, uUp, M.cyan);

    // cyan chine strip and deck-edge strip
    const chOff = Vector3.Cross(lUp.normalize(), v(0, 0, 1)).scale(s * 0.9);
    beam(`chineLight${s}`, v(s * ch.x, ch.y, hullFwd).add(chOff), v(s * ch.x, ch.y, hullAft).add(chOff), 0.4, 0.4, v(0, 1, 0), M.cyan);
    beam(`deckEdgeLight${s}`, v(s * (B2 + 0.25), deckY - 2.2, 110), v(s * (B2 + 0.25), deckY - 2.2, -118), 0.4, 0.3, v(0, 1, 0), M.cyan);
  });

  // stepped stern transom
  box("transomTop", v(-B2 + 1, 28, -L2 + 1), v(B2 - 1, deckY - 1, hullAft + 1), M.hullMid);
  box("transomMid", v(-14, 21, -L2 + 2), v(14, 28, hullAft + 1), M.gunmetal);
  box("transomLow", v(-9, D.keelY - 0.5, -L2 + 3), v(9, 21, hullAft + 1), M.gunmetal);
  box("sternLights", v(-12, 25, -L2 + 1.4), v(12, 25.5, -L2 + 1.6), M.cyan);
  both((s) => tube(`thruster${s}`, v(s * 6, 17, -L2 + 4), v(s * 6, 17, -L2 + 0.5), 5, 4, 8, M.gunmetal));

  // =====================================================================
  // BOW MODULE  (broad, blunt prow with waterline docking bay)
  // =====================================================================
  const dk = D.dock;
  const bowFace = 118;
  both((s) => {
    box(`bowBlock${s}`, v(Math.min(s * dk.halfWidth, s * B2), D.keelY, hullFwd), v(Math.max(s * dk.halfWidth, s * B2), deckY - 1, 112), M.hullMid);
    box(`bowBlockFwd${s}`, v(Math.min(s * dk.halfWidth, s * 14), D.keelY, 112), v(Math.max(s * dk.halfWidth, s * 14), deckY - 1, bowFace), M.hullMid);
    const midY = (D.keelY + deckY - 1) / 2;
    beam(`bowChamfer${s}`, v(s * B2, midY, 112), v(s * 14, midY, bowFace), 1.2, deckY - 1 - D.keelY, v(0, 1, 0), M.hullLight);
    box(`bayFrameLight${s}`, v(s * (dk.halfWidth + 0.2) - 0.3, dk.sillY, bowFace), v(s * (dk.halfWidth + 0.2) + 0.3, dk.topY, bowFace + 0.4), M.cyan);
  });
  box("bowSill", v(-dk.halfWidth, D.keelY, hullFwd), v(dk.halfWidth, dk.sillY, bowFace), M.gunmetal);
  box("bowLintel", v(-dk.halfWidth, dk.topY, hullFwd), v(dk.halfWidth, deckY - 1, bowFace), M.hullMid);
  box("bayLintelLight", v(-dk.halfWidth, dk.topY - 0.5, bowFace), v(dk.halfWidth, dk.topY, bowFace + 0.4), M.cyan);
  box("dockBackWall", v(-dk.halfWidth, dk.sillY, hullFwd - 0.5), v(dk.halfWidth, dk.topY, hullFwd + 0.5), M.interior);
  box("dockFloor", v(-dk.halfWidth, dk.sillY - 0.3, hullFwd), v(dk.halfWidth, dk.sillY, bowFace), M.deckDark);
  for (let i = 0; i < 3; i++) {
    const z = hullFwd + 3 + i * 5;
    box(`dockCeilingLight${i}`, v(-5, dk.topY - 0.4, z), v(5, dk.topY - 0.2, z + 1), M.interiorLight);
  }
  const prowTop = v(0, deckY, 123), prowBot = v(0, dk.topY + 1.5, bowFace);
  beam("prowPlate", prowBot, prowTop, 28, 1.6, v(0, -1, 1), M.hullLight);
  both((s) => {
    beam(`prowCheek${s}`, v(s * 13.5, (deckY + dk.topY) / 2, bowFace), v(s * 13.5, (deckY + dk.topY) / 2, 121), 1.2, deckY - dk.topY, v(0, 1, 0), M.hullMid);
  });
  both((s) => box(`bowNumber${s}`, v(s * B2 - 0.1, 25, 104), v(s * B2 + 0.1 * s, 29, 109), M.hullLight));

  // bow door: hinged at the sill, segmented, rotates forward/down to form a ramp
  bowDoor.position = v(0, dk.sillY, bowFace + 0.4);
  const doorH = dk.topY - dk.sillY - 0.6;
  for (let i = 0; i < 4; i++) {
    const seg = doorH / 4;
    box(`bowDoorSeg${i}`, v(-dk.halfWidth + 0.4, i * seg + 0.08, -0.5), v(dk.halfWidth - 0.4, (i + 1) * seg - 0.08, 0.5),
      i % 2 === 0 ? M.gunmetal : M.hullMid, bowDoor);
  }
  box("bowDoorStripe", v(-1, 0.3, 0.5), v(1, doorH - 0.3, 0.7), M.yellow, bowDoor);

  // =====================================================================
  // FLIGHT DECK  (plated around ten lift openings)
  // =====================================================================
  const deckAftZ = -L2 + 1;
  const deckMainFwdZ = 112;
  const liftBands = Array.from({ length: CARRIER_SECTION_COUNT }, (_, i) => sectionZ(i))
    .sort((a, b) => a - b)
    .map((zc) => [zc - liftHalf, zc + liftHalf] as const);
  let zPrev = deckAftZ;
  liftBands.forEach(([z0, z1], k) => {
    box(`deckSpan${k}`, v(-B2, deckY - deckT, zPrev), v(B2, deckY, z0), M.deck);
    box(`deckCentre${k}`, v(-liftInner, deckY - deckT, z0), v(liftInner, deckY, z1), M.deck);
    both((s) => box(`deckEdge${k}${s}`, v(s > 0 ? liftOuter : -B2, deckY - deckT, z0), v(s > 0 ? B2 : -liftOuter, deckY, z1), M.deck));
    zPrev = z1;
  });
  box("deckSpanFwd", v(-B2, deckY - deckT, zPrev), v(B2, deckY, deckMainFwdZ), M.deck);
  box("deckFwd", v(-14, deckY - deckT, deckMainFwdZ), v(14, deckY, 123), M.deck);
  both((s) => beam(`deckChamfer${s}`, v(s * B2, deckY - deckT / 2, 112), v(s * 14, deckY - deckT / 2, 123), 6, deckT, v(0, 1, 0), M.deck, staticNode, s > 0 ? -3 : 3));
  box("deckSternLip", v(-B2 + 1, deckY - deckT - 0.4, -L2), v(B2 - 1, deckY - 0.4, -L2 + 1), M.hullLight);

  // lift wells (dark shafts under each opening)
  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    both((s) => {
      const cz = sectionZ(i);
      const lo = s > 0 ? liftInner : -liftOuter;
      const hi = s > 0 ? liftOuter : -liftInner;
      const top = deckY - deckT;
      const n = `well${i}${s > 0 ? "S" : "P"}`;
      box(`${n}Floor`, v(lo, wellFloorY - 0.3, cz - liftHalf), v(hi, wellFloorY, cz + liftHalf), M.interior);
      box(`${n}WallIn`, v(lo - 0.3, wellFloorY, cz - liftHalf), v(lo, top, cz + liftHalf), M.interior);
      box(`${n}WallOut`, v(hi, wellFloorY, cz - liftHalf), v(hi + 0.3, top, cz + liftHalf), M.interior);
      box(`${n}WallFwd`, v(lo, wellFloorY, cz + liftHalf), v(hi, top, cz + liftHalf + 0.3), M.interior);
      box(`${n}WallAft`, v(lo, wellFloorY, cz - liftHalf - 0.3), v(hi, top, cz - liftHalf), M.interior);
    });
  }

  // deck markings (flat, slightly raised to avoid z-fighting)
  const mk = deckY + 0.03;
  for (let z = -118; z < 118; z += 10) box(`centreDash${z}`, v(-0.4, deckY, z), v(0.4, mk, z + 5), M.yellow);
  both((s) => box(`edgeLine${s}`, v(s * 17.25 - 0.3, deckY, -118), v(s * 17.25 + 0.3, mk, 112), M.yellow));
  // section boundaries (fore | 0 | 1 | 2 | 3 | 4 | aft)
  for (let i = 0; i <= CARRIER_SECTION_COUNT; i++) {
    const z = sectionZ(0) + SEC.length / 2 - i * SEC.length; // 112.5 … -112.5
    const hw = z > deckMainFwdZ ? 14 : B2 - 0.5;
    box(`sectionLine${i}`, v(-hw, deckY, z - 0.3), v(hw, mk, z + 0.3), M.hullLight);
  }

  // large hardpoint sockets (centreline, centre of each section)
  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    tube(`largeSocket${i}`, v(0, deckY, sectionZ(i)), v(0, deckY + 0.15, sectionZ(i)), 1.8, 1.8, 12, M.gunmetal);
  }

  // deck-edge sponsons carrying the section small hardpoints
  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    both((s) => {
      const cz = sectionZ(i);
      box(`sponson${i}${s}`, v(s > 0 ? 18.5 : -22.5, deckY - deckT, cz - 3.2), v(s > 0 ? 22.5 : -18.5, deckY, cz + 3.2), M.hullMid);
      beam(`sponsonBrace${i}${s}`, v(s * 21.5, deckY - deckT, cz), v(s * 17.5, 30, cz), 1, 4, v(0, 0, 1), M.gunmetal);
    });
  }

  // =====================================================================
  // OUTRIGGERS + TORPEDO PONTOONS
  // =====================================================================
  const pd = D.pontoonDiameter;
  const pontoon = (name: string, x: number, zTail: number) => {
    const y = D.pontoonY;
    const tailLen = 6, bodyLen = 42, noseLen = 10;
    const z0 = zTail, z1 = z0 + tailLen, z2 = z1 + bodyLen, z3 = z2 + noseLen;
    tube(`${name}Tail`, v(x, y, z0), v(x, y, z1), 1.6, pd, 12, M.gunmetal);
    tube(`${name}Body`, v(x, y, z1), v(x, y, z2), pd, pd, 12, M.hullLight);
    tube(`${name}Nose`, v(x, y, z2), v(x, y, z3), pd, 0.2, 12, M.hullLight);
    tube(`${name}Band`, v(x, y, z2 - 2.5), v(x, y, z2 - 1.5), pd + 0.15, pd + 0.15, 12, M.gunmetal);
    box(`${name}Light`, v(x - 0.2, y + pd / 2 - 0.1, z1 + 4), v(x + 0.2, y + pd / 2 + 0.15, z2 - 4), M.cyan);
    // hydrofoil plane straight through the pontoon at its centreline (the waterline): -O-
    beam(`${name}Foil`, v(x, y, z1 + 14), v(x, y, z1 + 21), 18, 0.5, v(0, 1, 0), M.gunmetal);
    return (z1 + z2) / 2;
  };

  const strut = (name: string, s: number, rootZ: number, footZ: number) => {
    const rootP = v(s * 15.5, 23, rootZ);
    // foot ends on the pontoon centreline so the blade's end cap is buried inside the pontoon
    const footP = v(s * D.pontoonX, D.pontoonY, footZ);
    box(`${name}Shoulder`, v(s > 0 ? 13 : -19.5, 19, rootZ - 8), v(s > 0 ? 19.5 : -13, 27, rootZ + 8), M.hullLight);
    beam(`${name}Blade`, rootP, footP, 2.4, 10, v(0, 0, 1), M.hullLight);
    beam(`${name}Edge`, rootP.add(v(0, -0.6, 0)), footP.add(v(0, -0.6, 0)), 2.6, 3, v(0, 0, 1), M.gunmetal);
    beam(`${name}Light`, rootP.add(v(0, 1.4, 0)), footP.add(v(0, 1.4, 0)), 2.7, 0.35, v(0, 0, 1), M.cyan);
    // sleeve around the pontoon where the strut meets it
    tube(`${name}Collar`, v(footP.x, footP.y, footZ - 7), v(footP.x, footP.y, footZ + 7), pd + 0.5, pd + 0.5, 12, M.gunmetal);
  };

  both((s) => {
    const aftMid = pontoon(`pontoonAft${s}`, s * D.pontoonX, -L2);
    const fwdMid = pontoon(`pontoonFwd${s}`, s * D.pontoonX, L2 - 58);
    strut(`strutAft${s}`, s, -64, aftMid);
    strut(`strutFwd${s}`, s, 64, fwdMid);
  });

  // =====================================================================
  // DRONE LIFTS  (moving platforms with 10 m landing circles)
  // =====================================================================
  const lifts: TransformNode[] = [];
  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    for (const s of [1, -1]) {
      const idx = lifts.length;
      const node = new TransformNode(`carrier_lift${idx}`, scene);
      node.parent = root;
      node.position = v(s * LF.centreX, deckY, sectionZ(i));
      const e = liftHalf - 0.1;
      box(`lift${idx}Plate`, v(-e, -deckT, -e), v(e, 0, e), M.deckDark, node);
      ring(`lift${idx}Circle`, v(0, 0.03, 0), 10, 0.5, M.yellow, node);
      box(`lift${idx}CrossA`, v(-2, 0, -0.25), v(2, 0.03, 0.25), M.yellow, node);
      box(`lift${idx}CrossB`, v(-0.25, 0, -2), v(0.25, 0.03, 2), M.yellow, node);
      lifts.push(node);
    }
  }

  // =====================================================================
  // HARDPOINT NODES
  // =====================================================================
  const sections: TransformNode[] = [];
  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    const node = new TransformNode(`carrier_section${i}`, scene);
    node.parent = root;
    node.position = v(0, deckY, sectionZ(i));
    sections.push(node);
  }

  // small hardpoints: fore pair, section pairs (sponsons), aft pair; starboard first
  const smallSpots: { x: number; z: number; yaw: number }[] = [];
  both((s) => smallSpots.push({ x: s * 12, z: 117, yaw: 0 }));
  for (let i = 0; i < CARRIER_SECTION_COUNT; i++) {
    both((s) => smallSpots.push({ x: s * D.sponsonX, z: sectionZ(i), yaw: (s * Math.PI) / 2 }));
  }
  both((s) => smallSpots.push({ x: s * 15, z: -119, yaw: Math.PI }));
  const smallHardpoints = smallSpots.map((p, k) => {
    tube(`smallPad${k}`, v(p.x, deckY, p.z), v(p.x, deckY + 0.4, p.z), 3.4, 3.4, 12, M.gunmetal);
    const node = new TransformNode(`carrier_hardpoint${k}`, scene);
    node.parent = root;
    node.position = v(p.x, deckY + 0.4, p.z);
    return node;
  });

  // =====================================================================
  // LARGE EQUIPMENT  (built on a section node; turning parts go on `aim`)
  // =====================================================================
  type LargeBuilder = (P: TransformNode, aim: TransformNode, n: string) => void;

  /** Armoured mount plate that closes over both lifts of a section. */
  const mountPlate = (P: TransformNode, n: string, halfLen: number) => {
    box(`${n}_plate`, v(-17, 0, -halfLen), v(17, 0.8, halfLen), M.gunmetal, P);
    box(`${n}_plateLightF`, v(-16, 0.3, halfLen), v(16, 0.55, halfLen + 0.1), M.cyan, P);
    box(`${n}_plateLightA`, v(-16, 0.3, -halfLen - 0.1), v(16, 0.55, -halfLen), M.cyan, P);
  };

  const LARGE: Record<LargeEquipment, LargeBuilder> = {
    command: (P, _aim, n) => {
      mountPlate(P, n, 21);
      box(`${n}_level1`, v(-11, 0.8, -18), v(11, 7, 16), M.hullLight, P);
      box(`${n}_level1Win`, v(-11.15, 4.4, -16), v(11.15, 5.6, 15.85), M.window, P);
      box(`${n}_level2`, v(-8.5, 7, -14), v(8.5, 12, 10), M.hullMid, P);
      box(`${n}_level2Win`, v(-8.65, 10, -12), v(8.65, 11.2, 9.85), M.window, P);
      box(`${n}_bridge`, v(-6, 12, -10), v(6, 16, 6), M.hullLight, P);
      box(`${n}_bridgeWin`, v(-6.15, 14, -9), v(6.15, 15.3, 5.85), M.window, P);
      // sloped faceted fronts
      beam(`${n}_l1Front`, v(0, 0.8, 19.5), v(0, 7, 16), 22, 1.2, v(0, 0, 1), M.hullLight, P);
      beam(`${n}_l2Front`, v(0, 7, 12.5), v(0, 12, 10), 17, 1.2, v(0, 0, 1), M.hullMid, P);
      beam(`${n}_bridgeFront`, v(0, 12, 8), v(0, 16, 6), 12, 1.2, v(0, 0, 1), M.window, P);
      for (const s of [1, -1]) {
        box(`${n}_sponson${s}`, v(s > 0 ? 11 : -13, 3, -6), v(s > 0 ? 13 : -11, 8, 6), M.gunmetal, P);
        box(`${n}_sponsonLight${s}`, v(s > 0 ? 13 : -13.1, 5.5, -5), v(s > 0 ? 13.1 : -13, 6, 5), M.cyan, P);
      }
      // radome, masts, antennas
      const t = 16;
      tube(`${n}_radomeBase`, v(0, t, 0), v(0, t + 1.5, 0), 3, 2.5, 8, M.gunmetal, P);
      sphere(`${n}_radome`, v(0, t + 4.2, 0), 6, M.radome, P);
      tube(`${n}_mainMast`, v(0, t, -6), v(0, t + 20, -6), 1.0, 0.5, 6, M.gunmetal, P);
      beam(`${n}_yard1`, v(-5, t + 12, -6), v(5, t + 12, -6), 0.4, 0.4, v(0, 1, 0), M.gunmetal, P);
      beam(`${n}_yard2`, v(-3, t + 16, -6), v(3, t + 16, -6), 0.3, 0.3, v(0, 1, 0), M.gunmetal, P);
      for (const s of [1, -1]) {
        tube(`${n}_mast${s}`, v(s * 3.5, t, -8), v(s * 3.5, t + 13, -8), 0.6, 0.3, 6, M.gunmetal, P);
        tube(`${n}_whip${s}`, v(s * 4.5, t, 4), v(s * 4.5, t + 9, 4), 0.3, 0.15, 5, M.gunmetal, P);
      }
      box(`${n}_mastLight`, v(-0.4, t + 20, -6.4), v(0.4, t + 20.6, -5.6), M.cyan, P);
    },

    longRangeScanner: (P, aim, n) => {
      mountPlate(P, n, 10);
      tube(`${n}_pedestal`, v(0, 0.8, 0), v(0, 6, 0), 9, 6, 12, M.hullMid, P);
      tube(`${n}_collar`, v(0, 6, 0), v(0, 7, 0), 6.5, 6.5, 12, M.gunmetal, P);
      aim.position = v(0, 7, 0);
      tube(`${n}_mast`, v(0, 0, 0), v(0, 5, 0), 2, 1.6, 8, M.gunmetal, aim);
      beam(`${n}_brace`, v(0, 4, -0.5), v(0, 10, -2), 3, 1, v(0, 0, 1), M.gunmetal, aim);
      // big tilted phased-array face
      const a = v(0, 3, 1.5), b = v(0, 14.5, -2.5);
      beam(`${n}_array`, a, b, 26, 1.2, v(0, 0, 1), M.hullLight, aim);
      const nrm = v(0, 4, 11.5).normalize(); // face normal (forward, tilted up)
      beam(`${n}_arrayFace`, a.add(nrm.scale(0.65)), b.add(nrm.scale(0.65)), 24, 0.2, v(0, 0, 1), M.window, aim);
      beam(`${n}_arrayLight`, b.add(nrm.scale(0.8)).add(v(0, -0.6, 0.2)), b.add(nrm.scale(0.8)).add(v(0, -0.4, 0.1)), 24, 0.3, v(0, 0, 1), M.cyan, aim);
      sphere(`${n}_dome`, v(0, 17, -3.5), 3, M.radome, aim);
    },

    railgun: (P, aim, n) => {
      mountPlate(P, n, 10);
      tube(`${n}_barbette`, v(0, 0.8, 0), v(0, 3, 0), 13, 13, 16, M.gunmetal, P);
      aim.position = v(0, 3, 0);
      box(`${n}_house`, v(-6, 0, -8), v(6, 4.5, 5), M.hullLight, aim);
      beam(`${n}_glacis`, v(0, 0, 8), v(0, 4.5, 5), 12, 1.2, v(0, 0, 1), M.hullLight, aim);
      box(`${n}_roof`, v(-4, 4.5, -6), v(4, 5.3, 2), M.hullMid, aim);
      box(`${n}_capacitors`, v(-5, 0.5, -11), v(5, 4, -8), M.gunmetal, aim);
      box(`${n}_capLight`, v(-4.5, 1.8, -11.1), v(4.5, 2.3, -11), M.cyan, aim);
      for (const s of [1, -1]) {
        beam(`${n}_rail${s}`, v(s * 1.5, 3, 4), v(s * 1.5, 3, 26), 1.0, 2.4, v(0, 1, 0), M.gunmetal, aim);
      }
      beam(`${n}_core`, v(0, 3, 6), v(0, 3, 25), 0.8, 0.5, v(0, 1, 0), M.cyan, aim);
      for (const z of [12, 19]) box(`${n}_bridge${z}`, v(-2.2, 4.2, z), v(2.2, 4.8, z + 1), M.hullMid, aim);
      box(`${n}_muzzle`, v(-2.5, 1.5, 25), v(2.5, 4.5, 27), M.gunmetal, aim);
    },

    artillery: (P, aim, n) => {
      mountPlate(P, n, 10);
      tube(`${n}_barbette`, v(0, 0.8, 0), v(0, 3, 0), 12, 12, 16, M.gunmetal, P);
      aim.position = v(0, 3, 0);
      box(`${n}_house`, v(-5.5, 0, -7), v(5.5, 5, 4), M.hullLight, aim);
      box(`${n}_roof`, v(-4.5, 5, -5.5), v(4.5, 5.6, 2.5), M.hullMid, aim);
      box(`${n}_mantlet`, v(-4.5, 1, 4), v(4.5, 4, 7.5), M.gunmetal, aim);
      box(`${n}_bustle`, v(-4.5, 1, -10), v(4.5, 4.5, -7), M.gunmetal, aim);
      box(`${n}_light`, v(-5.6, 3.2, -6), v(5.6, 3.5, 3), M.cyan, aim);
      for (const x of [-2.4, 0, 2.4]) {
        tube(`${n}_barrel${x}`, v(x, 2.6, 7.5), v(x, 2.6, 23), 1.3, 1.0, 10, M.gunmetal, aim);
        tube(`${n}_brake${x}`, v(x, 2.6, 22), v(x, 2.6, 24), 1.6, 1.6, 10, M.gunmetal, aim);
      }
    },
  };

  // =====================================================================
  // SMALL EQUIPMENT  (built on a hardpoint node; whole mount turns)
  // =====================================================================
  type SmallBuilder = (P: TransformNode, n: string) => void;
  const SMALL: Record<SmallEquipment, SmallBuilder> = {
    pointDefence: (P, n) => {
      box(`${n}_base`, v(-1.5, 0, -1.5), v(1.5, 1, 1.5), M.gunmetal, P);
      tube(`${n}_dome`, v(0, 1, 0), v(0, 2.6, 0), 3.2, 2.2, 8, M.hullLight, P);
      for (const s of [1, -1]) tube(`${n}_barrel${s}`, v(s * 0.5, 1.9, 1), v(s * 0.5, 1.9, 5), 0.4, 0.3, 6, M.gunmetal, P);
    },
    antiAir: (P, n) => {
      box(`${n}_base`, v(-1.3, 0, -1.3), v(1.3, 0.8, 1.3), M.gunmetal, P);
      box(`${n}_house`, v(-1.2, 0.8, -1.4), v(1.2, 2.4, 1.2), M.hullLight, P);
      for (const s of [1, -1]) tube(`${n}_barrel${s}`, v(s * 0.5, 1.8, 1), v(s * 0.5, 4.0, 4.8), 0.35, 0.3, 6, M.gunmetal, P);
    },
    beacon: (P, n) => {
      box(`${n}_base`, v(-1, 0, -1), v(1, 0.8, 1), M.hullMid, P);
      tube(`${n}_mast`, v(0, 0.8, 0), v(0, 9, 0), 0.6, 0.25, 6, M.gunmetal, P);
      beam(`${n}_arm`, v(-1.5, 6, 0), v(1.5, 6, 0), 0.2, 0.2, v(0, 1, 0), M.gunmetal, P);
      box(`${n}_light`, v(-0.4, 9, -0.4), v(0.4, 9.8, 0.4), M.cyan, P);
    },
    sensor: (P, n) => {
      tube(`${n}_stub`, v(0, 0, 0), v(0, 1.8, 0), 1.6, 1.2, 8, M.gunmetal, P);
      sphere(`${n}_dome`, v(0, 3.3, 0), 3.2, M.radome, P);
    },
    smallTurret: (P, n) => {
      box(`${n}_house`, v(-1.5, 0, -1.8), v(1.5, 1.6, 1.6), M.hullLight, P);
      box(`${n}_roof`, v(-1, 1.6, -1.2), v(1, 1.9, 0.8), M.gunmetal, P);
      tube(`${n}_barrel`, v(0, 0.9, 1.6), v(0, 0.9, 6), 0.6, 0.5, 8, M.gunmetal, P);
    },
  };

  // ---------- merge static geometry per material ----------
  if (opts.mergeStatic !== false) {
    const groups = new Map<unknown, Mesh[]>();
    for (const m of staticMeshes) {
      const key = m.material;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(m);
    }
    groups.forEach((meshes) => {
      if (meshes.length < 2) return;
      const merged = Mesh.MergeMeshes(meshes, true, true);
      if (merged) {
        merged.parent = staticNode;
        merged.name = `carrier_static_${(merged.material?.name ?? "mat").replace("carrier_", "")}`;
      }
    });
  }

  // ---------- loadout ----------
  const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
  const largeEq: (TransformNode | null)[] = Array(CARRIER_SECTION_COUNT).fill(null);
  const largeAim: (TransformNode | null)[] = Array(CARRIER_SECTION_COUNT).fill(null);
  const smallEq: (TransformNode | null)[] = Array(SMALL_HARDPOINT_COUNT).fill(null);
  let current: CarrierLoadout = DEFAULT_CARRIER_LOADOUT;

  const isLiftCovered = (index: number) => current.sections[Math.floor(index / 2)] !== null;

  const setLift = (index: number, t: number) => {
    const node = lifts[index];
    if (!node) return false;
    const covered = isLiftCovered(index);
    node.position.y = deckY - LF.travel * (covered ? 0 : clamp(t, 0, 1));
    return !covered;
  };

  const applyLoadout = (loadout: CarrierLoadout): string[] => {
    const errors = validateCarrierLoadout(loadout);
    if (errors.length > 0) return errors;
    current = { sections: [...loadout.sections], smallHardpoints: [...loadout.smallHardpoints] };

    current.sections.forEach((kind, i) => {
      largeEq[i]?.dispose();
      largeEq[i] = null;
      largeAim[i] = null;
      if (kind === null) return;
      const eq = new TransformNode(`carrier_section${i}_${kind}`, scene);
      eq.parent = sections[i]!;
      const aim = new TransformNode(`carrier_section${i}_aim`, scene);
      aim.parent = eq;
      LARGE[kind](eq, aim, `s${i}_${kind}`);
      largeEq[i] = eq;
      largeAim[i] = aim;
    });

    current.smallHardpoints.forEach((kind, k) => {
      smallEq[k]?.dispose();
      smallEq[k] = null;
      if (kind === null) return;
      const eq = new TransformNode(`carrier_hardpoint${k}_${kind}`, scene);
      eq.parent = smallHardpoints[k]!;
      eq.rotation.y = smallSpots[k]!.yaw;
      SMALL[kind](eq, `hp${k}_${kind}`);
      smallEq[k] = eq;
    });

    // covered lifts snap back to deck level
    lifts.forEach((node, i) => {
      if (isLiftCovered(i)) node.position.y = deckY;
    });
    return [];
  };

  // ---------- other controls ----------
  const setDoorOpen = (t: number) => {
    const a = (clamp(t, 0, 1) * 110 * Math.PI) / 180; // 20° past horizontal: hullborne, the ramp tip meets the water
    orient(bowDoor, v(1, 0, 0), v(0, Math.cos(a), Math.sin(a)));
  };
  const setRideHeight = (t: number) => {
    root.position.y = -D.hullborneDrop * (1 - clamp(t, 0, 1));
  };
  const setSectionAim = (section: number, yaw: number) => {
    const aim = largeAim[section];
    if (aim) aim.rotation.y = yaw;
  };
  const setHardpointAim = (index: number, yaw: number) => {
    const eq = smallEq[index];
    if (eq) eq.rotation.y = yaw;
  };

  const initial = applyLoadout(opts.loadout ?? DEFAULT_CARRIER_LOADOUT);
  if (initial.length > 0) throw new Error(`Invalid carrier loadout: ${initial.join(" ")}`);
  setDoorOpen(opts.doorOpen ?? 0);
  setRideHeight(opts.rideHeight ?? 1);

  return {
    root,
    bowDoor,
    sections,
    lifts,
    smallHardpoints,
    get loadout() {
      return current;
    },
    applyLoadout,
    setLift,
    setSectionAim,
    setHardpointAim,
    setDoorOpen,
    setRideHeight,
    dispose: () => {
      root.dispose(false, true);
      Object.values(M).forEach((m) => m.dispose());
    },
  };
}

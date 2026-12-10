// PlanetRenderer.ts
// CREATED: 2026-12-02 08:35 NZDT

//modules
import * as BABYLON
from "@babylonjs/core";

import {
    createNoise3D
}
from "simplex-noise";

//shared
import {
    type ExplorationOverlay,
    Logger,
    type PlanetView,
    type PlanetViewState,
    type Region
}
from "@archipeligo/shared";

import type {
    StrategicPlanet
}
from "@/types/index.js";

//local
import type {
    RenderMode
}
from "./RenderMode.js";

//start
type Color =
    [
        number,
        number,
        number,
        number
    ];

const cloudNoiseGenerator =
            createNoise3D();

//
// Neighbour rings used to soften region
// values across borders in default mode.
// Each sd5 ring is ~2,100 km wide (8x an
// sd8 ring), so ring 2 is left out.
// Add 0.25 to restore it.
//
const BlendRingWeights:
    readonly number[] = [
        1.5,
        0.5
    ];

//
// Cartographic base. Exploration is drawn
// on top as a separate overlay.
//
const CartographicBaseColor:
    Color = [
        0.16,
        0.18,
        0.18,
        1
    ];

//
// Exploration overlay colours. Fringe
// vertices use the explored colour at zero
// alpha so the edge fades rather than
// darkening.
//
const ExploredColor:
    Color = [
        0.30,
        0.60,
        0.68,
        1
    ];

const CurrentCellColor:
    Color = [
        1.00,
        0.85,
        0.10,
        1
    ];

//
// Overlay sits just above the planet
// surface, below the cloud shell (1.005).
//
const ExplorationOverlayScale =
    1.0015;

//
// Current-cell marker: a fixed ring, a
// centre dot and an expanding, fading
// pulse ring. Sits above the overlay and
// below the cloud shell. Sizes are
// fractions of the planet radius
// (0.012 ~ 720 km, about three sd8 cells).
//
const CurrentCellMarkerScale =
    1.003;

const CurrentCellMarkerRadius =
    0.012;

const CurrentCellPulseSeconds =
    1.6;

const CurrentCellPulseGrowth =
    1.5;

export class PlanetRenderer {

    private static currentRenderMode:
        RenderMode =
            "regions";

    private static explorationOverlay:
        ExplorationOverlay | null =
            null;


    public static render(
        scene: BABYLON.Scene,
        strategicPlanet: StrategicPlanet,
        renderMode: RenderMode,
        planetViewState: PlanetViewState,
        onRegionSelected?:
            (
                region: Region
            ) => void
    ): void {

        this.currentRenderMode =
            renderMode;

        //
        // Shared per-render data: region lookup
        // and sd5 vertex neighbours.
        //
        const context =
            this.createContext(
                strategicPlanet,
                planetViewState
            );

        //
        // Build the planet mesh from the sd5
        // boundary geometry: interior triangles
        // as-is, border triangles split so each
        // Region is a crisp, flat-edged area.
        //

        const {
            geometry
        } = context;

        const renderMesh =
            new BABYLON.Mesh(
                "planet",
                scene
            );

        const vertexData =
            new BABYLON.VertexData();

        vertexData.positions =
            geometry.positions;

        vertexData.indices =
            geometry.indices;

        vertexData.normals =
            geometry.normals;

        vertexData.colors =
            this.expandColors(
                geometry,
                this.buildColors(
                    context,
                    renderMode
                )
            );

        vertexData.applyToMesh(
            renderMesh
        );


        //
        // Region picking is deliberately disabled in
        // cartographic mode. Cartography uses cell
        // exploration state rather than region
        // interaction.
        //

        if (
            onRegionSelected &&
            renderMode !==
                "cartographic"
        ) {

            this.enableRegionPicking(
                scene,
                renderMesh,
                context,
                onRegionSelected
            );
        }


        //
        // Planet material.
        //

        const material =
            new BABYLON.StandardMaterial(
                "planetMaterial",
                scene
            );

        material.specularColor =
            BABYLON.Color3.Black();

        material.backFaceCulling =
            false;

        renderMesh.material =
            material;


        //
        // Discovered cells, cartographic only.
        //

        if (
            renderMode ===
                "cartographic" &&
            this.explorationOverlay
        ) {

            this.renderExplorationOverlay(
                scene,
                this.explorationOverlay,
                renderMesh
            );
        }


        //
        // Clouds are only required by the default
        // physical planet presentation.
        //

        if (
            renderMode ===
                "default"
        ) {

            this.renderCloudShell(
                scene,
                context,
                renderMesh
            );
        }
    }

    private static createContext(
        strategicPlanet: StrategicPlanet,
        viewState: PlanetViewState
    ): RenderContext {

        return {
            view:
                strategicPlanet.view,

            viewState,

            regionLookup:
                this.buildRegionLookup(
                    strategicPlanet.regions
                ),

            neighbours:
                this.buildNeighbours(
                    strategicPlanet.view
                ),

            geometry:
                this.buildBoundaryGeometry(
                    strategicPlanet.view
                )
        };
    }


    //
    // Render geometry with crisp Region
    // borders.
    //
    // Vertex colours interpolate across a
    // triangle, so a triangle whose corners
    // lie in different Regions smears one
    // colour into the next over ~2,100 km.
    //
    // Instead, every render vertex takes its
    // colour from one sd5 "owner" vertex.
    // Triangles are handled by how many
    // Regions their corners span:
    //
    //   1 Region:  emitted unchanged,
    //              sharing the sd5 vertices.
    //   2 Regions: cut along the line joining
    //              the two edge midpoints
    //              (marching triangles), so
    //              borders run smoothly through
    //              edge midpoints.
    //   3 Regions: cut into three pieces that
    //              meet at the centroid.
    //
    // Midpoints and centroids are duplicated
    // once per side, each copy owned by the
    // corner on that side, so the colour
    // steps exactly on the cut line while
    // still blending smoothly inside a
    // Region (default mode).
    //
    // Vertices 0..vertexCount-1 are the sd5
    // vertices themselves (owner = self).
    //
    private static buildBoundaryGeometry(
        view: PlanetView
    ): BoundaryGeometry {

        const source =
            view.vertices;

        const regionIds =
            view.vertexRegionIds;

        const positions:
            number[] =
                Array.from(
                    source
                );

        const owners:
            number[] =
                Array.from(
                    {
                        length:
                            view.vertexCount
                    },
                    (
                        _: unknown,
                        index: number
                    ) =>
                        index
                );

        const indices:
            number[] =
                [];

        //
        // Append a point on the sphere: the
        // normalised average of the given sd5
        // vertices, scaled to their mean radius.
        //
        const addPoint =
            (
                owner: number,
                ...corners: number[]
            ): number => {

                let x = 0;
                let y = 0;
                let z = 0;
                let radius = 0;

                for (
                    const corner
                    of corners
                ) {

                    const cx =
                        source[corner * 3]!;

                    const cy =
                        source[corner * 3 + 1]!;

                    const cz =
                        source[corner * 3 + 2]!;

                    x += cx;
                    y += cy;
                    z += cz;

                    radius +=
                        Math.hypot(
                            cx,
                            cy,
                            cz
                        );
                }

                radius /=
                    corners.length;

                const length =
                    Math.hypot(
                        x,
                        y,
                        z
                    ) || 1;

                positions.push(
                    x / length * radius,
                    y / length * radius,
                    z / length * radius
                );

                owners.push(
                    owner
                );

                return owners.length - 1;
            };

        for (
            let i = 0;
            i < view.indices.length;
            i += 3
        ) {

            const a =
                view.indices[i]!;

            const b =
                view.indices[i + 1]!;

            const c =
                view.indices[i + 2]!;

            const ra =
                regionIds[a]!;

            const rb =
                regionIds[b]!;

            const rc =
                regionIds[c]!;

            //
            // 1 Region.
            //
            if (
                ra === rb &&
                rb === rc
            ) {

                indices.push(
                    a,
                    b,
                    c
                );

                continue;
            }

            //
            // 3 Regions: each corner keeps the
            // area nearest to it.
            //
            if (
                ra !== rb &&
                rb !== rc &&
                rc !== ra
            ) {

                for (
                    const [
                        corner,
                        next,
                        previous
                    ]
                    of [
                        [a, b, c],
                        [b, c, a],
                        [c, a, b]
                    ] as const
                ) {

                    const toNext =
                        addPoint(
                            corner,
                            corner,
                            next
                        );

                    const centre =
                        addPoint(
                            corner,
                            a,
                            b,
                            c
                        );

                    const toPrevious =
                        addPoint(
                            corner,
                            corner,
                            previous
                        );

                    indices.push(
                        corner,
                        toNext,
                        centre,

                        corner,
                        centre,
                        toPrevious
                    );
                }

                continue;
            }

            //
            // 2 Regions. Rotate (keeping winding)
            // so p and q share a Region and r is
            // the odd one out.
            //
            const [
                p,
                q,
                r
            ] =
                ra === rb
                    ? [a, b, c]
                    : rb === rc
                        ? [b, c, a]
                        : [c, a, b];

            //
            // p/q side: quad p, q, mid(q,r),
            // mid(r,p).
            //
            const qrNear =
                addPoint(
                    q,
                    q,
                    r
                );

            const rpNear =
                addPoint(
                    p,
                    r,
                    p
                );

            indices.push(
                p,
                q,
                qrNear,

                p,
                qrNear,
                rpNear
            );

            //
            // r side: triangle mid(q,r), r,
            // mid(r,p).
            //
            const qrFar =
                addPoint(
                    r,
                    q,
                    r
                );

            const rpFar =
                addPoint(
                    r,
                    r,
                    p
                );

            indices.push(
                qrFar,
                r,
                rpFar
            );
        }

        //
        // Sphere normals: the normalised
        // position. Avoids lighting seams where
        // vertices are duplicated.
        //
        const normals =
            new Float32Array(
                positions.length
            );

        for (
            let i = 0;
            i < positions.length;
            i += 3
        ) {

            const x =
                positions[i]!;

            const y =
                positions[i + 1]!;

            const z =
                positions[i + 2]!;

            const length =
                Math.hypot(
                    x,
                    y,
                    z
                ) || 1;

            normals[i] =
                x / length;

            normals[i + 1] =
                y / length;

            normals[i + 2] =
                z / length;
        }

        Logger.debug(
            `Boundary geometry: ` +
            `${owners.length} vertices, ` +
            `${indices.length / 3} triangles ` +
            `(sd5: ${view.vertexCount}, ` +
            `${view.indices.length / 3}).`
        );

        return {
            positions:
                new Float32Array(
                    positions
                ),

            normals,

            indices:
                new Uint32Array(
                    indices
                ),

            owners:
                new Uint32Array(
                    owners
                )
        };
    }


    //
    // Expand per-sd5-vertex colours to the
    // render vertices via their owners.
    //
    private static expandColors(
        geometry: BoundaryGeometry,
        vertexColors: Float32Array
    ): Float32Array {

        const {
            owners
        } = geometry;

        const colors =
            new Float32Array(
                owners.length * 4
            );

        for (
            let i = 0;
            i < owners.length;
            i++
        ) {

            const from =
                owners[i]! * 4;

            colors[i * 4] =
                vertexColors[from]!;

            colors[i * 4 + 1] =
                vertexColors[from + 1]!;

            colors[i * 4 + 2] =
                vertexColors[from + 2]!;

            colors[i * 4 + 3] =
                vertexColors[from + 3]!;
        }

        return colors;
    }

    //
    // sd5 vertex neighbours derived from the
    // triangle indices (PlanetView carries no
    // neighbour table).
    //
    private static buildNeighbours(
        view: PlanetView
    ): number[][] {

        const sets:
            Set<number>[] =
                Array.from(
                    {
                        length:
                            view.vertexCount
                    },
                    () =>
                        new Set<number>()
                );

        for (
            let i = 0;
            i < view.indices.length;
            i += 3
        ) {

            const a =
                view.indices[i]!;

            const b =
                view.indices[i + 1]!;

            const c =
                view.indices[i + 2]!;

            sets[a]!.add(b).add(c);
            sets[b]!.add(a).add(c);
            sets[c]!.add(a).add(b);
        }

        return sets.map(
            set =>
                [
                    ...set
                ]
        );
    }

    private static renderCloudShell(
        scene: BABYLON.Scene,
        context: RenderContext,
        parent: BABYLON.Mesh
    ): void {

        const {
            view
        } = context;

        const cloudMesh =
            new BABYLON.Mesh(
                "cloudShell",
                scene
            );

        cloudMesh.parent =
            parent;

        const scale =
            1.005;

        const positions =
            new Float32Array(
                view.vertices.length
            );

        for (
            let i = 0;
            i < positions.length;
            i++
        ) {

            positions[i] =
                view.vertices[i]! *
                scale;
        }

        const vertexData =
            new BABYLON.VertexData();

        vertexData.positions =
            positions;

        vertexData.indices =
            view.indices;

        const normals:
            number[] =
            [];

        BABYLON.VertexData.ComputeNormals(

            positions,

            view.indices,

            normals
        );

        vertexData.normals =
            normals;

        vertexData.colors =
            this.buildCloudColors(
                context
            );

        vertexData.applyToMesh(
            cloudMesh
        );

        const material =
            new BABYLON.StandardMaterial(
                "cloudMaterial",
                scene
            );

        material.specularColor =
            BABYLON.Color3.Black();

        material.backFaceCulling =
            false;

        material.emissiveColor =
            BABYLON.Color3.White();

        material.alphaMode =
            BABYLON.Constants.ALPHA_COMBINE;

        cloudMesh.hasVertexAlpha =
            true;

        cloudMesh.material =
            material;
    }

    private static buildColors(
        context: RenderContext,
        renderMode: RenderMode
    ): Float32Array {

        const {
            view,
            regionLookup
        } = context;

        const colors =
            new Float32Array(
                view.vertexCount * 4
            );

        for (
            let vertex = 0;
            vertex < view.vertexCount;
            vertex++
        ) {

            let color: Color;

            const region =
                regionLookup.get(
                    view.vertexRegionIds[
                        vertex
                    ]!
                );

            if (
                renderMode ===
                    "cartographic"
            ) {

                color =
                    CartographicBaseColor;
            }
            else if (
                !region
            ) {

                color = [
                    1,
                    0,
                    1,
                    1
                ];
            }
            else if (
                renderMode ===
                    "default"
            ) {

                color =
                    this.oceanColor(
                        this.blendedRegionValue(
                            context,
                            vertex,
                            (
                                r: Region
                            ) =>
                                r.geology.volcanism
                        )
                    );
            }
            else {

                color =
                    this.getRegionColor(
                        region,
                        renderMode
                    );
            }

            if (
                renderMode !==
                    "cartographic" &&
                region &&
                context.viewState
                    .selectedRegion
                    ?.id ===
                    region.id
            ) {

                color = [
                    1,
                    1,
                    0,
                    1
                ];
            }

            colors.set(
                color,
                vertex * 4
            );
        }

        return colors;
    }

    //
    // Weighted average of a region property
    // over a vertex and its neighbour rings.
    // Replaces blendedVolcanism and
    // blendedStorminess.
    //
    private static blendedRegionValue(
        context: RenderContext,
        vertex: number,
        selector: (
            region: Region
        ) => number
    ): number {

        const {
            view,
            regionLookup,
            neighbours
        } = context;

        const visited =
            new Set<number>([
                vertex
            ]);

        let ring:
            number[] = [
                vertex
            ];

        let total =
            0;

        let weightTotal =
            0;

        for (
            let ringIndex = 0;
            ringIndex < BlendRingWeights.length;
            ringIndex++
        ) {

            const weight =
                BlendRingWeights[
                    ringIndex
                ]!;

            const nextRing:
                number[] = [];

            for (
                const id
                of ring
            ) {

                const region =
                    regionLookup.get(
                        view.vertexRegionIds[
                            id
                        ]!
                    );

                if (
                    region
                ) {

                    total +=
                        selector(
                            region
                        ) *
                        weight;

                    weightTotal +=
                        weight;
                }

                for (
                    const neighbour
                    of neighbours[id] ?? []
                ) {

                    if (
                        visited.has(
                            neighbour
                        )
                    ) {
                        continue;
                    }

                    visited.add(
                        neighbour
                    );

                    nextRing.push(
                        neighbour
                    );
                }
            }

            ring =
                nextRing;
        }

        return weightTotal > 0
            ? total /
                weightTotal
            : 0;
    }

    private static cloudColor(
        density: number,
        storminess: number
    ): Color {

        const densityFactor =
            Math.max(
                0,
                Math.min(
                    1,
                    (
                        density -
                        0.15
                    ) /
                    0.10
                )
            );

        const coverage =
            densityFactor *
            densityFactor *
            (
                3 -
                2 *
                densityFactor
            );

        const stormFactor =
            Math.max(
                0,
                Math.min(
                    1,
                    (
                        storminess -
                        0.45
                    ) /
                    0.40
                )
            );

        const stormStrength =
            stormFactor *
            stormFactor *
            (
                3 -
                2 *
                stormFactor
            );

        const darkness =
            stormStrength *
            densityFactor *
            0.55;

        const red =
            1 -
            darkness *
            0.85;

        const green =
            1 -
            darkness *
            0.80;

        const blue =
            1 -
            darkness *
            0.70;

        const opacity =
            coverage *
            (
                0.45 +
                stormStrength *
                0.25
            );

        return [
            red,
            green,
            blue,
            opacity
        ];
    }

    private static buildCloudColors(
        context: RenderContext
    ): Float32Array {

        const {
            view,
            regionLookup
        } = context;

        const colors =
            new Float32Array(
                view.vertexCount * 4
            );

        const positions =
            view.vertices;

        let minDensity =
            Infinity;

        let maxDensity =
            -Infinity;

        let minStorminess =
            Infinity;

        let maxStorminess =
            -Infinity;

        for (
            let vertex = 0;
            vertex < view.vertexCount;
            vertex++
        ) {

            const region =
                regionLookup.get(
                    view.vertexRegionIds[
                        vertex
                    ]!
                );

            if (
                !region
            ) {

                //
                // Float32Array starts at zero,
                // so this vertex stays fully
                // transparent.
                //
                continue;
            }

            const storminess =
                this.blendedRegionValue(
                    context,
                    vertex,
                    (
                        r: Region
                    ) =>
                        this.storminess(
                            r
                        )
                );

            minStorminess =
                Math.min(
                    minStorminess,
                    storminess
                );

            maxStorminess =
                Math.max(
                    maxStorminess,
                    storminess
                );

            const x =
                positions[
                    vertex * 3
                ] ?? 0;

            const y =
                positions[
                    vertex * 3 + 1
                ] ?? 0;

            const z =
                positions[
                    vertex * 3 + 2
                ] ?? 0;

            const radius =
                Math.sqrt(
                    x * x +
                    y * y +
                    z * z
                );

            const nx =
                x / radius;

            const ny =
                y / radius;

            const nz =
                z / radius;

            const density =
                this.cloudDensity(
                    storminess,
                    nx,
                    ny,
                    nz
                );

            minDensity =
                Math.min(
                    minDensity,
                    density
                );

            maxDensity =
                Math.max(
                    maxDensity,
                    density
                );

            colors.set(
                this.cloudColor(
                    density,
                    storminess
                ),
                vertex * 4
            );
        }

        Logger.info(
            "Cloud ranges",
            {
                minDensity,
                maxDensity,
                minStorminess,
                maxStorminess
            }
        );

        return colors;
    }

    private static buildRegionLookup(
        regions: Region[]
    ): Map<
        number,
        Region
    > {

        const result =
            new Map<
                number,
                Region
            >();

        for (
            const region
            of regions
        ) {

            result.set(

                region.id,

                region
            );
        }

        return result;
    }

    private static getRegionColor(
        region: Region,
        renderMode: RenderMode
    ): Color {

        switch (
            renderMode
        ) {

            case "regions":

                return this.regionColor(
                    region.id
                );

            case "temperature":

                return this.temperatureColor(
                    region.climate.temperature
                );

            case "moisture":

                return this.moistureColor(
                    region.climate.moisture
                );

            case "storms":

                return this.stormColor(
                    this.storminess(
                        region
                    )
                );

            case "volcanism":

                return this.volcanismColor(
                    region.geology.volcanism
                );

            case "resources":

                return this.resourceColor(

                    region.geology.volcanism *
                    region.geology.islandDensity
                );

            case "islandDensity":

                return this.islandColor(
                    region.geology.islandDensity
                );

            default:

                return this.oceanColor(
                    region.geology.volcanism
                );
        }
    }

    private static storminess(
        region: Region
    ): number {

        return Math.max(

            0,

            Math.min(

                1,

                region.climate.temperature *
                region.climate.moisture
            )
        );
    }

    private static oceanColor(
        volcanism: number
    ): Color {

        const t =
            Math.max(
                0,
                Math.min(
                    1,
                    volcanism
                )
            );

        return [

            0.04 +
            (
                0.75 - 0.04
            ) * t,

            0.30 +
            (
                0.94 - 0.30
            ) * t,

            0.32 +
            (
                1.00 - 0.32
            ) * t,

            1
        ];
    }

    private static temperatureColor(
        value: number
    ): Color {

        return [

            value,

            0,

            1 - value,

            1
        ];
    }

    private static moistureColor(
        value: number
    ): Color {

        return [

            0,

            value,

            0,

            1
        ];
    }

    private static stormColor(
        value: number
    ): Color {

        return [

            value,

            value,

            0,

            1
        ];
    }

    private static volcanismColor(
        value: number
    ): Color {

        return [

            value,

            value * 0.35,

            0,

            1
        ];
    }

    private static resourceColor(
        value: number
    ): Color {

        return [

            value,

            value,

            value * 0.2,

            1
        ];
    }

    private static islandColor(
        value: number
    ): Color {

        return [

            0,

            value,

            value,

            1
        ];
    }

    private static regionColor(
        regionId: number
    ): Color {

        const hash =
            this.hash(
                regionId
            );

        return [

            (hash & 255) / 255,

            (
                (hash >> 8) &
                255
            ) / 255,

            (
                (hash >> 16) &
                255
            ) / 255,

            1
        ];
    }

    //
    // Integer hash (MurmurHash3 finaliser).
    // Spreads small sequential Region IDs
    // across all 32 bits so neighbouring
    // IDs get clearly different colours.
    // The +1 stops Region 0 hashing to 0
    // (which would render black).
    //
    private static hash(
        value: number
    ): number {

        let hash =
            (value + 1) | 0;

        hash ^=
            hash >>> 16;

        hash =
            Math.imul(
                hash,
                0x85ebca6b
            );

        hash ^=
            hash >>> 13;

        hash =
            Math.imul(
                hash,
                0xc2b2ae35
            );

        hash ^=
            hash >>> 16;

        return hash >>> 0;
    }

    private static cloudDensity(
        storminess: number,
        x: number,
        y: number,
        z: number
    ): number {

        const weather =
            this.cloudNoise(
                x,
                y,
                z
            );

        const latitude =
            Math.abs(
                y
            );

        const latitudeFactor =
            1 -
            latitude * 0.25;

        return (
            weather *
            latitudeFactor
        ) *
        (
            0.25 +
            storminess * 0.65
        );
    }

    private static cloudNoise(
        x: number,
        y: number,
        z: number
    ): number {

        const octave1 =
            cloudNoiseGenerator(

                x * 2,

                y * 2,

                z * 2
            );

        const octave2 =
            cloudNoiseGenerator(

                x * 4,

                y * 4,

                z * 4
            );

        const octave3 =
            cloudNoiseGenerator(

                x * 8,

                y * 8,

                z * 8
            );

        const value =

            octave1 * 0.50 +

            octave2 * 0.35 +

            octave3 * 0.15;

        return (
            value + 1
        ) * 0.5;
    }

    private static refreshColors(
        mesh: BABYLON.Mesh,
        context: RenderContext
    ): void {

        const colors =
            this.expandColors(
                context.geometry,
                this.buildColors(
                    context,
                    this.currentRenderMode
                )
            );

        mesh.setVerticesData(
            BABYLON.VertexBuffer.ColorKind,
            colors
        );
    }

    private static enableRegionPicking(
        scene: BABYLON.Scene,
        renderMesh: BABYLON.Mesh,
        context: RenderContext,
        onRegionSelected:
            (
                region: Region
            ) => void
    ): void {

        const {
            view,
            regionLookup
        } = context;

        scene.onPointerObservable.add(
            pointerInfo => {

                if (
                    pointerInfo.type !==
                    BABYLON.PointerEventTypes.POINTERPICK
                ) {

                    return;
                }

                const pick =
                    scene.pick(
                        scene.pointerX,
                        scene.pointerY
                    );

                if (
                    !pick?.hit ||
                    pick.pickedMesh !== renderMesh
                ) {

                    return;
                }

                const vertex =
                    this.nearestPickedVertex(
                        context.geometry,
                        pick
                    );

                if (
                    vertex === undefined
                ) {

                    return;
                }

                const region =
                    regionLookup.get(
                        view.vertexRegionIds[
                            vertex
                        ]!
                    );

                if (
                    !region
                ) {

                    return;
                }

                Logger.info(
                    `Selected region ${region.id}`
                );

                context.viewState.selectedRegion =
                    region;

                this.refreshColors(
                    renderMesh,
                    context
                );

                onRegionSelected(
                    region
                );
            }
        );
    }

    //
    // Of the picked triangle's three vertices,
    // return the sd5 owner of the one nearest
    // the hit point.
    // Babylon's barycentric weights are:
    // vertex 0 = bu, vertex 1 = bv,
    // vertex 2 = 1 - bu - bv.
    //
    private static nearestPickedVertex(
        geometry: BoundaryGeometry,
        pick: BABYLON.PickingInfo
    ): number | undefined {

        const faceId =
            pick.faceId;

        if (
            faceId === undefined ||
            faceId < 0
        ) {

            return undefined;
        }

        const offset =
            faceId * 3;

        if (
            offset + 2 >=
                geometry.indices.length
        ) {

            return undefined;
        }

        const weights = [
            pick.bu,
            pick.bv,
            1 - pick.bu - pick.bv
        ];

        let corner =
            0;

        if (
            weights[1]! >
                weights[corner]!
        ) {
            corner = 1;
        }

        if (
            weights[2]! >
                weights[corner]!
        ) {
            corner = 2;
        }

        //
        // Map the render vertex back to the sd5
        // vertex whose Region it shows.
        //
        const renderVertex =
            geometry.indices[
                offset + corner
            ];

        return renderVertex === undefined
            ? undefined
            : geometry.owners[
                renderVertex
            ];
    }

    //
    // Set before render(); null clears it
    // (no expedition, or a new planet).
    //
    public static setExplorationOverlay(
        overlay: ExplorationOverlay | null
    ): void {

        this.explorationOverlay =
            overlay;
    }

    //
    // sd8 mesh of the discovered cells and
    // their fringe, parented to the planet so
    // it rotates with it.
    //
    private static renderExplorationOverlay(
        scene: BABYLON.Scene,
        overlay: ExplorationOverlay,
        parent: BABYLON.Mesh
    ): void {

        const vertexCount =
            overlay.explored.length;

        if (
            vertexCount === 0 ||
            overlay.indices.length === 0
        ) {

            return;
        }

        const positions =
            overlay.vertices;

        //
        // Sphere normals from positions.
        //
        const normals =
            new Float32Array(
                positions.length
            );

        const colors =
            new Float32Array(
                vertexCount * 4
            );

        for (
            let v = 0;
            v < vertexCount;
            v++
        ) {

            const x =
                positions[v * 3]!;

            const y =
                positions[v * 3 + 1]!;

            const z =
                positions[v * 3 + 2]!;

            const length =
                Math.hypot(
                    x,
                    y,
                    z
                ) || 1;

            normals[v * 3] =
                x / length;

            normals[v * 3 + 1] =
                y / length;

            normals[v * 3 + 2] =
                z / length;

            const color =
                v ===
                    overlay.currentVertex
                    ? CurrentCellColor
                    : ExploredColor;

            colors[v * 4] =
                color[0];

            colors[v * 4 + 1] =
                color[1];

            colors[v * 4 + 2] =
                color[2];

            colors[v * 4 + 3] =
                overlay.explored[v] === 1
                    ? color[3]
                    : 0;
        }

        const overlayMesh =
            new BABYLON.Mesh(
                "explorationOverlay",
                scene
            );

        overlayMesh.parent =
            parent;

        overlayMesh.scaling =
            new BABYLON.Vector3(
                ExplorationOverlayScale,
                ExplorationOverlayScale,
                ExplorationOverlayScale
            );

        overlayMesh.isPickable =
            false;

        const vertexData =
            new BABYLON.VertexData();

        vertexData.positions =
            positions;

        vertexData.indices =
            overlay.indices;

        vertexData.normals =
            normals;

        vertexData.colors =
            colors;

        vertexData.applyToMesh(
            overlayMesh
        );

        const material =
            new BABYLON.StandardMaterial(
                "explorationOverlayMaterial",
                scene
            );

        material.specularColor =
            BABYLON.Color3.Black();

        material.backFaceCulling =
            false;

        material.alphaMode =
            BABYLON.Constants.ALPHA_COMBINE;

        overlayMesh.hasVertexAlpha =
            true;

        overlayMesh.material =
            material;

        if (
            overlay.currentVertex !== null
        ) {

            this.renderCurrentCellMarker(
                scene,
                positions,
                overlay.currentVertex,
                parent
            );
        }

        Logger.debug(
            `Exploration overlay: ` +
            `${vertexCount} vertices, ` +
            `${overlay.indices.length / 3} triangles.`
        );
    }

    //
    // Ring marker on the player's current
    // cell, aligned to the surface and lit
    // by emission so it shows on the night
    // side too. Parented to the planet; the
    // pulse observer is removed when the
    // marker is disposed with the planet.
    //
    private static renderCurrentCellMarker(
        scene: BABYLON.Scene,
        positions: Float32Array,
        vertex: number,
        parent: BABYLON.Mesh
    ): void {

        if (
            vertex * 3 + 2 >=
                positions.length
        ) {

            return;
        }

        const surface =
            new BABYLON.Vector3(
                positions[vertex * 3]!,
                positions[vertex * 3 + 1]!,
                positions[vertex * 3 + 2]!
            );

        const planetRadius =
            surface.length();

        if (
            planetRadius === 0
        ) {

            return;
        }

        const normal =
            surface.scale(
                1 / planetRadius
            );

        const radius =
            planetRadius *
            CurrentCellMarkerRadius;

        //
        // Root: on the surface, local +Y
        // along the surface normal.
        //
        const marker =
            new BABYLON.TransformNode(
                "currentCellMarker",
                scene
            );

        marker.parent =
            parent;

        marker.position =
            normal.scale(
                planetRadius *
                CurrentCellMarkerScale
            );

        const orientation =
            new BABYLON.Quaternion();

        BABYLON.Quaternion.FromUnitVectorsToRef(
            BABYLON.Vector3.Up(),
            normal,
            orientation
        );

        marker.rotationQuaternion =
            orientation;

        //
        // Fixed ring and centre dot.
        //
        const solidMaterial =
            this.createMarkerMaterial(
                "currentCellMarkerMaterial",
                scene
            );

        const ring =
            BABYLON.MeshBuilder.CreateTorus(
                "currentCellRing",
                {
                    diameter:
                        radius * 2,
                    thickness:
                        radius * 0.18,
                    tessellation:
                        48
                },
                scene
            );

        const dot =
            BABYLON.MeshBuilder.CreateCylinder(
                "currentCellDot",
                {
                    diameter:
                        radius * 0.45,
                    height:
                        radius * 0.05,
                    tessellation:
                        24
                },
                scene
            );

        //
        // Pulse ring: grows from the fixed
        // ring outward and fades to nothing.
        //
        const pulseMaterial =
            this.createMarkerMaterial(
                "currentCellPulseMaterial",
                scene
            );

        const pulse =
            BABYLON.MeshBuilder.CreateTorus(
                "currentCellPulse",
                {
                    diameter:
                        radius * 2,
                    thickness:
                        radius * 0.12,
                    tessellation:
                        48
                },
                scene
            );

        ring.material =
            solidMaterial;

        dot.material =
            solidMaterial;

        pulse.material =
            pulseMaterial;

        for (
            const mesh of [
                ring,
                dot,
                pulse
            ]
        ) {

            mesh.parent =
                marker;

            mesh.isPickable =
                false;
        }

        const observer =
            scene.onBeforeRenderObservable.add(
                () => {

                    const t =
                        (
                            performance.now() /
                            1000 /
                            CurrentCellPulseSeconds
                        ) % 1;

                    const size =
                        1 +
                        t *
                        CurrentCellPulseGrowth;

                    pulse.scaling.set(
                        size,
                        1,
                        size
                    );

                    pulseMaterial.alpha =
                        1 - t;
                }
            );

        marker.onDisposeObservable.add(
            () => {

                scene.onBeforeRenderObservable.remove(
                    observer
                );

                solidMaterial.dispose();

                pulseMaterial.dispose();
            }
        );
    }

    private static createMarkerMaterial(
        name: string,
        scene: BABYLON.Scene
    ): BABYLON.StandardMaterial {

        const material =
            new BABYLON.StandardMaterial(
                name,
                scene
            );

        material.disableLighting =
            true;

        material.emissiveColor =
            new BABYLON.Color3(
                CurrentCellColor[0],
                CurrentCellColor[1],
                CurrentCellColor[2]
            );

        material.diffuseColor =
            BABYLON.Color3.Black();

        material.specularColor =
            BABYLON.Color3.Black();

        material.backFaceCulling =
            false;

        return material;
    }
}


interface RenderContext {

    view:
        PlanetView;

    //
    // The one view state (owned by main).
    // Selection lives here, not in the
    // renderer.
    //
    viewState:
        PlanetViewState;

    regionLookup:
        Map<
            number,
            Region
        >;

    neighbours:
        number[][];

    geometry:
        BoundaryGeometry;
}


//
// Render mesh with crisp Region borders.
// owners[i] is the sd5 vertex whose colour
// and Region render vertex i shows.
//
interface BoundaryGeometry {

    positions:
        Float32Array;

    normals:
        Float32Array;

    indices:
        Uint32Array;

    owners:
        Uint32Array;
}

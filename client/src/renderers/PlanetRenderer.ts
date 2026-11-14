//modules
import * as BABYLON
from "@babylonjs/core";

import {
    createNoise3D
}
from "simplex-noise";

//shared
import {
    Logger
}
from "@archipeligo/shared";

import type {
    Game,
    Region,
    PlanetGenerationResult,
    PlanetViewState
}
from "@archipeligo/shared";

//local
import type {
    RenderMode
}
from "./RenderMode.js";

import {
    RegionInfoPanel
}
from "../ui/RegionInfoPanel.js";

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

export class PlanetRenderer {

    private static selectedRegionId:
        string | null =
        null;

    private static currentRenderMode:
        RenderMode =
            "regions";


    public static render(
        scene: BABYLON.Scene,
        planetData: PlanetGenerationResult,
        renderMode: RenderMode,
        planetViewState: PlanetViewState,
        onRegionSelected?:
            (
                region: Region
            ) => void
    ): void {

        this.currentRenderMode =
            renderMode;

        const {
            mesh
        } = planetData;

        const renderMesh =
            new BABYLON.Mesh(
                "planet",
                scene
            );

        const vertexData =
            new BABYLON.VertexData();

        vertexData.positions =
            mesh.vertices;

        vertexData.indices =
            mesh.indices;

        const normals:
            number[] =
            [];

        BABYLON.VertexData.ComputeNormals(

            vertexData.positions,

            vertexData.indices,

            normals
        );

        vertexData.normals =
            normals;

        vertexData.colors =
            this.buildColors(
                planetData,
                renderMode,
                planetViewState
            );

        vertexData.applyToMesh(
            renderMesh
        );

        if (
            onRegionSelected
        ) {

            this.enableRegionPicking(
                scene,
                renderMesh,
                planetData,
                planetViewState,
                onRegionSelected
            );
        }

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

        if (
            renderMode ===
            "default"
        ) {

            this.renderCloudShell(
                scene,
                planetData,
                renderMesh
            );
        }
    }

    private static renderCloudShell(
        scene: BABYLON.Scene,
        planetData: PlanetGenerationResult,
        parent: BABYLON.Mesh
    ): void {

        const {
            mesh
        } = planetData;

        const cloudMesh =
            new BABYLON.Mesh(
                "cloudShell",
                scene
            );

        cloudMesh.parent =
            parent;

        const positions =
            [
                ...mesh.vertices
            ];

        const scale =
            1.005;

        for (
            let i = 0;
            i < positions.length;
            i += 3
        ) {

            positions[i] =
                (
                    positions[i] ??
                    0
                ) *
                scale;

            positions[i + 1] =
                (
                    positions[i + 1] ??
                    0
                ) *
                scale;

            positions[i + 2] =
                (
                    positions[i + 2] ??
                    0
                ) *
                scale;
        }

        const vertexData =
            new BABYLON.VertexData();

        vertexData.positions =
            positions;

        vertexData.indices =
            mesh.indices;

        const normals:
            number[] =
            [];

        BABYLON.VertexData.ComputeNormals(

            positions,

            mesh.indices,

            normals
        );

        vertexData.normals =
            normals;

        vertexData.colors =
            this.buildCloudColors(
                planetData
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
        planetData: PlanetGenerationResult,
        renderMode: RenderMode,
        planetViewState: PlanetViewState,
    ): number[] {

        const {
            mesh,
            regions
        } = planetData;

        const colors:
            number[] =
            [];

        const regionLookup =
            this.buildRegionLookup(
                regions
            );

        for (
            let cellId = 0;
            cellId <
                mesh.cells.length;
            cellId++
        ) {

            const cell =
                mesh.cells[
                    cellId
                ];

            if (
                !cell
            ) {
                continue;
            }

            const region =
                regionLookup.get(
                    cell.regionId
                );

            if (
                !region
            ) {

                colors.push(
                    1,
                    0,
                    1,
                    1
                );

                continue;
            }

            let color: Color;

            if (
                renderMode ===
                "default"
            ) {

                const blendedVolcanism =
                    this.blendedVolcanism(
                        planetData,
                        cellId,
                        regionLookup
                    );

                color =
                    this.oceanColor(
                        blendedVolcanism
                    );
            }

                        else if (
                renderMode === "cartographic"
            )
            {
                color =
                    this.getCartographicColor(
                        cellId,
                        planetViewState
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
                this.selectedRegionId ===
                    region.id
            ) {

                color = [
                    1,
                    1,
                    0,
                    1
                ];
            }

            colors.push(
                ...color
            );
        }

        return colors;
    }

    private static blendedStorminess(
        planetData: PlanetGenerationResult,
        cellId: number,
        regionLookup: Map<
            string,
            Region
        >
    ): number {

        const {
            mesh
        } = planetData;

        const visited =
            new Set<number>();

        let total =
            0;

        let weightTotal =
            0;

        const accumulate =
            (
                id: number,
                weight: number
            ): void => {

                if (
                    visited.has(
                        id
                    )
                ) {
                    return;
                }

                visited.add(
                    id
                );

                const cell =
                    mesh.cells[
                        id
                    ];

                if (
                    !cell
                ) {
                    return;
                }

                const region =
                    regionLookup.get(
                        cell.regionId
                    );

                if (
                    !region
                ) {
                    return;
                }

                total +=
                    this.storminess(
                        region
                    ) *
                    weight;

                weightTotal +=
                    weight;
            };

        //
        // Ring 0
        //
        accumulate(
            cellId,
            1.5 //Ring 0 density here
        );

        const ring1:
            number[] =
            [];

        //
        // Ring 1
        //
        const offset =
            cellId * 6;

        for (
            let i = 0;
            i < 6;
            i++
        ) {

        const neighbourId =
            mesh.neighbors[
                offset + i
            ] ?? -1;

            if (
                neighbourId < 0
            ) {
                continue;
            }

            ring1.push(
                neighbourId
            );

            accumulate(
                neighbourId,
                0.5 //Ring 1 density here
            );
        }

        //
        // Ring 2
        //
        for (
            const ring1Id
            of ring1
        ) {

            const ring1Offset =
                ring1Id * 6;

            for (
                let i = 0;
                i < 6;
                i++
            ) {

                const ring2Id =
                    mesh.neighbors[
                        ring1Offset + i
                    ] ?? -1;

                if (
                    ring2Id < 0
                ) {
                    continue;
                }

                accumulate(
                    ring2Id,
                    0.25 //Ring 2 density here
                );
            }
        }

        return weightTotal > 0
            ? total /
                weightTotal
            : 0;
    }

    private static blendedVolcanism(
        planetData: PlanetGenerationResult,
        cellId: number,
        regionLookup: Map<
            string,
            Region
        >
    ): number {

        const {
            mesh
        } = planetData;

        const visited =
            new Set<number>();

        let total =
            0;

        let weightTotal =
            0;

        const accumulate =
            (
                id: number,
                weight: number
            ): void => {

                if (
                    visited.has(
                        id
                    )
                ) {
                    return;
                }

                visited.add(
                    id
                );

                const cell =
                    mesh.cells[
                        id
                    ];

                if (
                    !cell
                ) {
                    return;
                }

                const region =
                    regionLookup.get(
                        cell.regionId
                    );

                if (
                    !region
                ) {
                    return;
                }

                total +=
                    region
                        .geology
                        .volcanism *
                    weight;

                weightTotal +=
                    weight;
            };

        //
        // Ring 0
        //
        accumulate(
            cellId,
            1.5 //Ring 0 density here
        );

        const ring1:
            number[] =
            [];

        //
        // Ring 1
        //
        const offset =
            cellId * 6;

        for (
            let i = 0;
            i < 6;
            i++
        ) {

            const neighbourId =
                mesh.neighbors[
                    offset + i
                ] ?? -1;

            if (
                neighbourId < 0
            ) {
                continue;
            }

            ring1.push(
                neighbourId
            );

            accumulate(
                neighbourId,
                0.5 //Ring 1 density here
            );
        }

        //
        // Ring 2
        //
        for (
            const ring1Id
            of ring1
        ) {

            const ring1Offset =
                ring1Id * 6;

            for (
                let i = 0;
                i < 6;
                i++
            ) {

            const ring2Id =
                mesh.neighbors[
                    ring1Offset + i
                ] ?? -1;

                if (
                    ring2Id < 0
                ) {
                    continue;
                }

                accumulate(
                    ring2Id,
                    0.25 //Ring 2 density here
                );
            }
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
        planetData: PlanetGenerationResult
    ): number[] {

        const {
            mesh,
            regions
        } = planetData;

        const colors:
            number[] =
            [];

        const regionLookup =
            this.buildRegionLookup(
                regions
            );

        const positions =
            mesh.vertices;

        let minDensity =
            Infinity;

        let maxDensity =
            -Infinity;

        let minStorminess =
            Infinity;

        let maxStorminess =
            -Infinity;

        for (
            let index = 0;
            index < mesh.cells.length;
            index++
        ) {

            const cell =
                mesh.cells[
                    index
                ];

            if (
                !cell
            ) {
                throw new Error(
                    `Cloud cell '${index}' not found.`
                );
            }

            const region =
                regionLookup.get(
                    cell.regionId
                );

            if (
                !region
            ) {

                colors.push(
                    0,
                    0,
                    0,
                    0
                );

                continue;
            }

            const storminess =
                this.blendedStorminess(
                    planetData,
                    index,
                    regionLookup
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
                    index * 3
                ] ?? 0;

            const y =
                positions[
                    index * 3 + 1
                ] ?? 0;

            const z =
                positions[
                    index * 3 + 2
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

            const color =
                this.cloudColor(
                    density,
                    storminess
                );

            colors.push(
                ...color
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

    private static buildCloudCoverage(
        planetData: PlanetGenerationResult
    ): number[] {

        const {
            mesh,
            regions
        } = planetData;

        const coverage:
            number[] =
            [];

        const regionLookup =
            this.buildRegionLookup(
                regions
            );

        const positions =
            mesh.vertices;

        for (
            let index = 0;
            index < mesh.cells.length;
            index++
        ) {

            const cell =
                mesh.cells[
                    index
                ];

            if (
                !cell
            ) {
                throw new Error(
                    `Cloud coverage cell '${index}' not found.`
                );
            }

            const region =
                regionLookup.get(
                    cell.regionId
                );

            if (
                !region
            ) {

                coverage.push(
                    0
                );

                continue;
            }

            const storminess =
                this.blendedStorminess(
                    planetData,
                    index,
                    regionLookup
                );

            const x =
                positions[
                    index * 3
                ] ?? 0;

            const y =
                positions[
                    index * 3 + 1
                ] ?? 0;

            const z =
                positions[
                    index * 3 + 2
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

            coverage.push(

                this.cloudDensity(
                    storminess,
                    nx,
                    ny,
                    nz
                )
            );
        }

        return coverage;
    }

    private static buildRegionLookup(
        regions: Region[]
    ): Map<
        string,
        Region
    > {

        const result =
            new Map<
                string,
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

    private static getCartographicColor(
        cellId: number,
        planetViewState: PlanetViewState
    ): Color {

        const game =
            planetViewState.activeGame;

        if (
            !game
        ) {
            return [
                0.1,
                0.1,
                0.1,
                1
            ];
        }

        if (
            cellId ===
            game.currentCellId
        ) {
            return [
                1,
                0.85,
                0,
                1
            ];
        }

        const explored =
            this.isExplored(
                game,
                cellId
            );

        if (
            explored
        ) {
            return [
                0.25,
                0.45,
                0.75,
                1
            ];
        }

        return [
            0.05,
            0.05,
            0.05,
            1
        ];
    }

    private static isExplored(
        game: Game,
        cellId: number
    ): boolean {

        const byteIndex =
            Math.floor(
                cellId / 8
            );

        const bitIndex =
            cellId % 8;

        if (
            byteIndex >=
            game.exploredCells.length
        ) {
            return false;
        }

        return (
            ( game.exploredCells[ byteIndex ] ?? 0 ) &
            ( 1 << bitIndex )
        ) !== 0;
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
        regionId: string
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

    private static hash(
        value: string
    ): number {

        let hash =
            0;

        for (
            let i = 0;
            i < value.length;
            i++
        ) {

            hash =
                (
                    (hash << 5)
                    - hash
                )
                +
                value.charCodeAt(
                    i
                );

            hash |= 0;
        }

        return Math.abs(
            hash
        );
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

        const latitude =
            Math.asin(
                y
            );

        const compressedLatitude =
            latitude * 0.10;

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
        planetData: PlanetGenerationResult,
        planetViewState: PlanetViewState
    ): void {

        const colors =
            this.buildColors(
                planetData,
                this.currentRenderMode,
                planetViewState
            );

        mesh.setVerticesData(
            BABYLON.VertexBuffer.ColorKind,
            colors
        );
    }
    
    private static enableRegionPicking(
        scene: BABYLON.Scene,
        renderMesh: BABYLON.Mesh,
        planetData: PlanetGenerationResult,
        planetViewState: PlanetViewState,
        onRegionSelected:
            (
                region: Region
            ) => void
    ): void {

        const {
            mesh,
            regions
        } = planetData;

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

                if (
                    !pick?.hit
                ) {

                    RegionInfoPanel.hide();

                    return;
                }

                const faceId =
                    pick.faceId;

                if (
                    faceId ===
                    undefined
                ) {

                    return;
                }

        const indexOffset =
            faceId * 3;

        const cellId =
            mesh.indices[
                indexOffset
            ];

        if (
            cellId === undefined
        )
        {

            return;
        }

        const cell =
            mesh.cells[
                cellId
            ];

        if (
            !cell
        )
        {
            return;
        }

        const region =
            regions.find(
                (
                    r: Region
                ) =>
                    r.id ===
                    cell.regionId
            );

                if (
                    !region
                ) {

                    return;
                }

                Logger.info(
                    `Selected region ${region.id}`
                );

                this.selectedRegionId =
                    region.id;

                this.refreshColors(
                        renderMesh,
                        planetData,
                        planetViewState
                    );

                onRegionSelected(
                    region
                );
            }
        );
    }

    public static setSelectedRegionId(
        regionId: string | null
    ): void {

        this.selectedRegionId =
            regionId;
    }

    public static getSelectedRegionId():
        string | null {

        return this.selectedRegionId;
    }

}

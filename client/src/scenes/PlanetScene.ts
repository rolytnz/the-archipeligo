import * as BABYLON
from "@babylonjs/core";

import {
    Logger
}
from "@archipeligo/shared";

import type {
    Cell,
    Game,
    PlanetGenerationResult,
    PlanetViewState,
    Region,
}
from "@archipeligo/shared";

import type {
    RenderMode,
}
from "@/renderers/index.js";

import {
    GameplayRenderer,
    PlanetRenderer
}
from "@/renderers/index.js";

import {
    RegionInfoPanel,
    ViewportService
}
from "@/ui/index.js";

import {
    Colors,
    Theme
}
from "@/styles/index.js";

export function createScene(
    engine: BABYLON.Engine,
    canvas: HTMLCanvasElement,
    planetData: PlanetGenerationResult,
    renderMode: RenderMode,
    planetViewState: PlanetViewState,
    onRegionSelected?: (
        region: Region
    ) => void
): BABYLON.Scene {

    function regionAreaKm2(
        planetData: PlanetGenerationResult,
        region: Region
    ): number {

        const {
            planet,
            mesh
        } = planetData;

        const regionCellCount =
            mesh.cells.filter(
                (
                    cell: Cell
                ) =>
                    cell.regionId ===
                    region.id
            ).length;

        const totalCellCount =
            mesh.cells.length;

        const planetAreaKm2 =
            4 *
            Math.PI *
            planet.radiusKm *
            planet.radiusKm;

        return (
            planetAreaKm2 *
            regionCellCount
        ) /
        totalCellCount;
    }

    function getStartingCell(
        region: Region,
        cells: Cell[]
    ): Cell {

        const regionCells =
            cells.filter(
                (
                    cell: Cell
                ) =>
                    cell.regionId ===
                    region.id
            );

        const firstCell =
            regionCells[0];

        if (
            !firstCell
        ) {

            throw new Error(
                `Region '${region.id}' contains no cells.`
            );
        }

        let closestCell =
            firstCell;

        let closestDistance =
            closestCell.center.angularDistanceTo(
                region.site
            );

        for (
            const cell
            of regionCells
        ) {

            const distance =
                cell.center.angularDistanceTo(
                    region.site
                );

            if (
                distance <
                closestDistance
            ) {

                closestDistance =
                    distance;

                closestCell =
                    cell;
            }
        }

        return closestCell;
    }

    const scene =
        new BABYLON.Scene(
            engine
        );

    ViewportService.initialize(
        scene
    );

    RegionInfoPanel.initialize(
        scene
    );

    RegionInfoPanel.onStartExpedition(
        (
            region: Region
        ) => {

            Logger.info(
                `Starting expedition in region ${region.id}`
            );

            const startingCell =
                getStartingCell(
                    region,
                    planetData.mesh.cells
                );

            const exploredCells =
                new Uint8Array(
                    Math.ceil(
                        planetData.mesh.cells.length /
                        8
                    )
                );

            const byteIndex =
                Math.floor(
                    startingCell.id /
                    8
                );

            const bitIndex =
                startingCell.id %
                8;

            const currentValue =
                exploredCells[
                    byteIndex
                ];

            if (
                currentValue === undefined
            ) {

                throw new Error(
                    `Invalid bitmap index ${byteIndex}`
                );
            }

            exploredCells[
                byteIndex
            ] =
                currentValue |
                (
                    1 << bitIndex
                );

            const game: Game = {

                planetId:
                    planetData.planet.id,

                playerId:
                    "player",

                playerPosition:
                    region.site,

                currentCellId:
                    startingCell.id,

                exploredCells
            };
            
            RegionInfoPanel.hide();

            GameplayRenderer.render(
                scene,
                game
            );
        }
    );

    scene.clearColor =
        Theme.toColor4(
            Colors.background
        );

    const camera =
        new BABYLON.ArcRotateCamera(

            "camera",

            -Math.PI / 2,

            Math.PI / 2.8,

            4,

            BABYLON.Vector3.Zero(),

            scene
        );

    if (
        planetViewState.camera
    ) {
        camera.alpha =
            planetViewState.camera.alpha;

        camera.beta =
            planetViewState.camera.beta;

        camera.radius =
            planetViewState.camera.radius;
    }

    camera.attachControl(
        canvas,
        true
    );

    camera.wheelDeltaPercentage =
        0.001;

    camera.lowerRadiusLimit =
        1.2;

    camera.upperRadiusLimit =
        4;

    camera.panningSensibility =
        0;

    const hemisphericLight =
        new BABYLON.HemisphericLight(
            "hemisphericLight",
            new BABYLON.Vector3(
                0,
                1,
                0
            ),
            scene
        );

    hemisphericLight.intensity =
        1.2;

    const fillLight =
        new BABYLON.HemisphericLight(
            "fillLight",
            new BABYLON.Vector3(
                0,
                -1,
                0
            ),
            scene
        );

    fillLight.intensity =
        0.7;

    PlanetRenderer.setSelectedRegionId(
        planetViewState
            .selectedRegion
            ?.id ??
        null
    );

    PlanetRenderer.render(

        scene,

        planetData,

        renderMode,

        (
            region: Region
        ) => {

            Logger.info(
                `Selected region ${region.name}`
            );

            const areaKm2 =
                regionAreaKm2(
                    planetData,
                    region
                );

            onRegionSelected?.(
                region
            );

            RegionInfoPanel.show(
                region,
                areaKm2
            );
        }
    );

    const mesh =
        scene.getMeshByName(
            "planet"
        );

    if (
        mesh
    ) {

        mesh.rotation.x =
            planetViewState
                .planetRotation.x;

        mesh.rotation.y =
            planetViewState
                .planetRotation.y;

        mesh.rotation.z =
            planetViewState
                .planetRotation.z;
    }

    scene.onBeforeRenderObservable
        .add(
            () => {

                const mesh =
                    scene.getMeshByName(
                        "planet"
                    );

                if (
                    mesh
                ) {

                    mesh.rotation.y +=
                        0.0005;
                }
            }
        );

    return scene;
}
// PlanetScene.ts
// CREATED: 2026-12-02 08:35 NZDT

import * as BABYLON
from "@babylonjs/core";

import {
    Logger,
    type PlanetViewState,
    type Region
}
from "@archipeligo/shared";

import {
    PlanetRenderer,
    type RenderMode
}
from "@/renderers/index.js";

import {
    type StrategicPlanet,
    countRegionVertices,
    findRegionAt,
    regionAreaKm2
}
from "@/types/index.js";

import {
    CartographicPanel,
    RegionPanel
}
from "@/ui/index.js";

import {
    Colors,
    Theme
}
from "@/styles/index.js";


export interface PlanetSceneEvents {

    onRegionSelected?: (
        region: Region
    ) => void;

    onStartExpedition?: (
        region: Region
    ) => void;

    onContinueExpedition?: () => void;
}


export function createScene(
    engine: BABYLON.Engine,
    canvas: HTMLCanvasElement,
    strategicPlanet: StrategicPlanet,
    renderMode: RenderMode,
    planetViewState: PlanetViewState,
    events?: PlanetSceneEvents
): BABYLON.Scene {


    function createPoleMarker(
        scene: BABYLON.Scene,
        planetMesh: BABYLON.AbstractMesh,
        name: string,
        y: number,
        color: BABYLON.Color3
    ): void {

        const marker =
            BABYLON.MeshBuilder.CreateCylinder(
                name,
                {
                    height:
                        0.12,

                    diameter:
                        0.012,

                    tessellation:
                        12
                },
                scene
            );

        marker.parent =
            planetMesh;

        marker.position =
            new BABYLON.Vector3(
                0,
                y,
                0
            );

        marker.isPickable =
            false;

        const material =
            new BABYLON.StandardMaterial(
                `${name}Material`,
                scene
            );

        material.diffuseColor =
            color;

        material.emissiveColor =
            color.scale(
                0.45
            );

        material.specularColor =
            BABYLON.Color3.Black();

        marker.material =
            material;
    }


    const scene =
        new BABYLON.Scene(
            engine
        );


    //
    // Region areas come from sd5 vertex
    // counts, computed once per scene.
    //
    const regionVertexCounts =
        countRegionVertices(
            strategicPlanet.view
        );


    RegionPanel.initialize();

    RegionPanel.onStartExpedition(
        (
            region: Region
        ) => {

            events
                ?.onStartExpedition
                ?.(
                    region
                );
        }
    );


    const game =
        planetViewState.activeGame;

    if (
        game
    ) {

        CartographicPanel.initialize();

        CartographicPanel.onContinueExpedition(
            () => {

                events
                    ?.onContinueExpedition
                    ?.();
            }
        );

        const currentRegion =
            findRegionAt(
                strategicPlanet,
                game.playerPosition
            );

        CartographicPanel.show(
            currentRegion?.name ??
                "Unknown",

            `${game.playerPosition.bearing.toFixed(
                2
            )}°, ` +
            `${game.playerPosition.elevation.toFixed(
                2
            )}°`,

            0,

            0
        );
    }


    scene.clearColor =
        Theme.toColor4(
            Colors.background
        );

    const camera =
        new BABYLON.ArcRotateCamera(
            "camera",
            -Math.PI /
                2,
            Math.PI /
                2,
            4,
            BABYLON.Vector3.Zero(),
            scene
        );

    camera.upVector =
        BABYLON.Vector3.Up();

    camera.lowerBetaLimit =
        10 *
        Math.PI /
        180;

    camera.upperBetaLimit =
        170 *
        Math.PI /
        180;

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


    //
    // The renderer reads and writes the
    // selected Region on planetViewState
    // directly; there is no separate copy.
    //
    PlanetRenderer.render(
        scene,
        strategicPlanet,
        renderMode,
        planetViewState,
        (
            region: Region
        ) => {

            Logger.info(
                `Selected region ${region.name}`
            );

            const areaKm2 =
                regionAreaKm2(
                    strategicPlanet,
                    regionVertexCounts,
                    region
                );

            events
                ?.onRegionSelected
                ?.(
                    region
                );

            RegionPanel.show(
                region,
                areaKm2
            );
        }
    );


    const planetMesh =
        scene.getMeshByName(
            "planet"
        );

    if (
        !planetMesh
    ) {

        throw new Error(
            "Rendered planet mesh was not found."
        );
    }

    planetMesh.rotation.x =
        planetViewState
            .planetRotation.x;

    planetMesh.rotation.y =
        planetViewState
            .planetRotation.y;

    planetMesh.rotation.z =
        planetViewState
            .planetRotation.z;


    //
    // Permanent polar markers.
    //
    // The rendered planet has radius 1.
    // Each thin cylinder begins at the pole
    // surface and extends slightly outward.
    //
    createPoleMarker(
        scene,
        planetMesh,
        "northPoleMarker",
        1.06,
        new BABYLON.Color3(
            0.90,
            0.24,
            0.18
        )
    );

    createPoleMarker(
        scene,
        planetMesh,
        "southPoleMarker",
        -1.06,
        new BABYLON.Color3(
            0.18,
            0.48,
            0.95
        )
    );


    //
    // Slow ambient planetary rotation around
    // the canonical north/south Y axis.
    //
    // Time-based rather than frame-based so the
    // rotation rate remains stable at different
    // frame rates.
    //
    const rotationRadiansPerSecond =
        0.03;

    scene.onBeforeRenderObservable.add(
        () => {

            const deltaSeconds =
                engine.getDeltaTime() /
                1000;

            planetMesh.rotation.y +=
                rotationRadiansPerSecond *
                deltaSeconds;
        }
    );

    return scene;
}


export function hideScenePanels():
    void {

    RegionPanel.hide();

    CartographicPanel.hide();
}

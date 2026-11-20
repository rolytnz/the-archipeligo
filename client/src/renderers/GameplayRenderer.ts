import * as BABYLON
from "@babylonjs/core";

import type {
    CarrierState,
    Region,
    WorldPosition
}
from "@archipeligo/shared";

import {
    CarrierDebugTrail
}
from "./CarrierDebugTrail.js";

import {
    OceanRenderer
}
from "./OceanRenderer.js";


export class GameplayRenderer {

    private static carrier:
        BABYLON.TransformNode | null =
            null;

    private static carrierDebugTrail:
        CarrierDebugTrail | null =
            null;

    private static gameplayCamera:
        BABYLON.ArcRotateCamera | null =
            null;

    private static oceanRenderer:
        OceanRenderer | null =
            null;


    public static render(
        scene: BABYLON.Scene,
        state: CarrierState,
        renderOrigin: WorldPosition,
        planetRadiusKm: number,
        region: Region
    ): void {

        this.clearScene(
            scene
        );

        this.createLight(
            scene
        );

        this.oceanRenderer =
            new OceanRenderer(
                scene,
                region
            );

        this.createCarrier(
            scene
        );

        this.carrierDebugTrail =
            new CarrierDebugTrail(
                scene
            );

        if (
            !this.carrier
        ) {

            throw new Error(
                "Carrier was not created."
            );
        }

        this.updateCarrierTransform(
            state,
            renderOrigin,
            planetRadiusKm
        );

        //
        // Position the ocean correctly before
        // the first rendered gameplay frame.
        //

        this.oceanRenderer
            ?.update(
                this.carrier.position,
                0
            );

        this.createCamera(
            scene,
            this.carrier
        );
    }


    public static updateCarrier(
        state: CarrierState,
        renderOrigin: WorldPosition,
        planetRadiusKm: number,
        deltaMilliseconds: number
    ): void {

        if (
            !this.carrier
        ) {

            return;
        }

        this.updateCarrierTransform(
            state,
            renderOrigin,
            planetRadiusKm
        );

        this.oceanRenderer
            ?.update(
                this.carrier.position,
                deltaMilliseconds
            );

        this.carrierDebugTrail
            ?.update(
                state.position,
                renderOrigin,
                planetRadiusKm,
                deltaMilliseconds
            );
    }


    public static rebaseRenderOrigin(
        renderOrigin: WorldPosition,
        planetRadiusKm: number
    ): void {

        this.carrierDebugTrail
            ?.rebase(
                renderOrigin,
                planetRadiusKm
            );
    }


    public static setOceanRegion(
        region: Region
    ): void {

        this.oceanRenderer
            ?.setRegion(
                region
            );
    }


    private static updateCarrierTransform(
        state: CarrierState,
        renderOrigin: WorldPosition,
        planetRadiusKm: number
    ): void {

        if (
            !this.carrier
        ) {

            return;
        }

        const offset =
            state.position
                .localOffsetFrom(
                    renderOrigin,
                    planetRadiusKm
                );

        const localPosition =
            new BABYLON.Vector3(
                offset.eastMeters,
                0,
                offset.northMeters
            );

        const headingRadians =
            state.heading *
            Math.PI /
            180;

        this.carrier.position.copyFrom(
            localPosition
        );

        this.carrier.rotation.y =
            headingRadians;
    }


    private static clearScene(
        scene: BABYLON.Scene
    ): void {

        this.carrierDebugTrail
            ?.dispose();

        this.carrierDebugTrail =
            null;

        this.oceanRenderer
            ?.dispose();

        this.oceanRenderer =
            null;

        this.carrier =
            null;

        this.gameplayCamera =
            null;

        for (
            const mesh
            of [ ...scene.meshes ]
        ) {

            mesh.dispose();
        }

        for (
            const transformNode
            of [ ...scene.transformNodes ]
        ) {

            transformNode.dispose();
        }

        for (
            const light
            of [ ...scene.lights ]
        ) {

            light.dispose();
        }

        for (
            const camera
            of [ ...scene.cameras ]
        ) {

            camera.dispose();
        }
    }


    private static createCamera(
        scene: BABYLON.Scene,
        target: BABYLON.TransformNode
    ): void {

        const camera =
            new BABYLON.ArcRotateCamera(

                "gameplayCamera",

                -Math.PI /
                    2,

                Math.PI /
                    3,

                500,

                target.position.clone(),

                scene
            );

        camera.fov =
            0.8;

        camera.lockedTarget =
            target;

        camera.lowerBetaLimit =
            5 *
            Math.PI /
            180;

        camera.upperBetaLimit =
            85 *
            Math.PI /
            180;

        camera.lowerRadiusLimit =
            300;

        camera.upperRadiusLimit =
            5000;

        camera.inertia =
            0.75;

        camera.attachControl(
            true
        );

        camera.minZ =
            1;

        camera.maxZ =
            50000;

        scene.activeCamera =
            camera;

        this.gameplayCamera =
            camera;
    }


    private static createLight(
        scene: BABYLON.Scene
    ): void {

        const light =
            new BABYLON.HemisphericLight(

                "gameplayLight",

                new BABYLON.Vector3(
                    0,
                    1,
                    0
                ),

                scene
            );

        light.intensity =
            1.5;
    }


    private static createCarrier(
        scene: BABYLON.Scene
    ): void {

        const carrier =
            new BABYLON.TransformNode(
                "carrier",
                scene
            );

        const hull =
            BABYLON.MeshBuilder
                .CreateBox(

                    "carrierHull",

                    {
                        width:
                            80,

                        height:
                            30,

                        depth:
                            250
                    },

                    scene
                );

        hull.parent =
            carrier;

        hull.position.y =
            15;


        //
        // Temporary bow marker.
        //
        // Babylon positive Z is treated as
        // the carrier's forward direction.
        //

        const bow =
            BABYLON.MeshBuilder
                .CreateCylinder(

                    "carrierBow",

                    {
                        height:
                            30,

                        diameterTop:
                            0,

                        diameterBottom:
                            60,

                        tessellation:
                            4
                    },

                    scene
                );

        bow.parent =
            carrier;

        bow.position.y =
            15;

        bow.position.z =
            120;

        bow.rotation.x =
            Math.PI /
            2;

        this.carrier =
            carrier;
    }
}
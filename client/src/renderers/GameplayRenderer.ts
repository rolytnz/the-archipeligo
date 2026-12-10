// GameplayRenderer.ts
// CREATED: 2026-12-02 08:52 NZDT

import * as BABYLON
from "@babylonjs/core";

import type {
    CarrierState,
    Game,
    Region,
    WorldPosition
}
from "@archipeligo/shared";

import {
    type Carrier,
    type CarrierConfigurator,
    CarrierRideController,
    createCarrier,
    createCarrierConfigurator
}
from "../objects/index.js";

import {
    CarrierDebugTrail
}
from "./CarrierDebugTrail.js";

import {
    OceanRenderer
}
from "./OceanRenderer.js";


export class GameplayRenderer {

    //
    // Positioning node: east/north offset
    // and heading, always at the waterline
    // (y = 0). The camera and ocean follow
    // this node.
    //
    private static carrier:
        BABYLON.TransformNode | null =
            null;

    //
    // Primitive-built model, parented to the
    // positioning node. setRideHeight() moves
    // its own root vertically, so the two
    // never fight over position.
    //
    private static carrierModel:
        Carrier | null =
            null;

    private static configurator:
        CarrierConfigurator | null =
        null;

    private static rideController:
        CarrierRideController | null =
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
        region: Region,
        game: Game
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

        this.createCarrierNode(
            scene,
            state,
            game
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

        this.updateRideHeight(
            state,
            deltaMilliseconds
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

    public static getConfigurator():
        CarrierConfigurator | null {

        return this.configurator;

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


    //
    // Hullborne below 50 km/h, rising to
    // foilborne by 150 km/h, rate-limited
    // by the ride controller.
    //
    private static updateRideHeight(
        state: CarrierState,
        deltaMilliseconds: number
    ): void {

        if (
            !this.carrierModel ||
            !this.rideController
        ) {

            return;
        }

        this.carrierModel.setRideHeight(
            this.rideController.update(
                state.speedKmH,
                deltaMilliseconds /
                1000
            )
        );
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

        //
        // Disposes the model's meshes and
        // its materials (the loops below
        // only catch meshes and nodes).
        //

        this.configurator
            ?.dispose();

        this.configurator =
            null;

        this.carrierModel
            ?.dispose();

        this.carrierModel =
            null;

        this.rideController =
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

    //
    // Both use metres, +Z forward and the
    // waterline at y = 0, so the model needs
    // no scale or rotation offset.
    //

    private static createCarrierNode(
        scene: BABYLON.Scene,
        state: CarrierState,
        game: Game
    ): void {

        const carrier =
            new BABYLON.TransformNode(
                "carrierAnchor",
                scene
            );

        const rideController =
            new CarrierRideController(
                state.speedKmH
            );

        const model =
            createCarrier(
                scene,
                {
                    rideHeight:
                        rideController.rideHeight,
                    
                    loadout:
                        game.carrierLoadout,
                }
            );

        model.root.parent =
            carrier;

        this.carrier =
            carrier;

        this.carrierModel =
            model;
        
        this.configurator =
            createCarrierConfigurator(
                scene,
                model,
                {
                    enabled:
                        false,
                },
        );

        this.rideController =
            rideController;
    }
}

import * as BABYLON
from "@babylonjs/core";

import type {
    GameSession
}
from "@archipeligo/shared";

export class GameplayRenderer {

    public static render(
        scene: BABYLON.Scene,
        session: GameSession
    ): void {

        this.clearScene(
            scene
        );

        this.createCamera(
            scene
        );

        this.createLight(
            scene
        );

        this.createOcean(
            scene
        );

        this.createShip(
            scene
        );
    }

    private static clearScene(
        scene: BABYLON.Scene
    ): void {

        for (
            const mesh
            of [ ...scene.meshes ]
        ) {

            mesh.dispose();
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
        scene: BABYLON.Scene
    ): void {

        const camera =
            new BABYLON.ArcRotateCamera(

                "gameplayCamera",

                -Math.PI / 2,

                Math.PI / 3,

                500,

                BABYLON.Vector3.Zero(),

                scene
            );

        camera.attachControl(
            true
        );

        scene.activeCamera =
            camera;
    }

    private static createLight(
        scene: BABYLON.Scene
    ): void {

        const light =
            new BABYLON.HemisphericLight(

                "light",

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

    private static createOcean(
        scene: BABYLON.Scene
    ): void {

        const ocean =
            BABYLON.MeshBuilder
                .CreateGround(

                    "ocean",

                    {

                        width:
                            20000,

                        height:
                            20000
                    },

                    scene
                );

        const material =
            new BABYLON.StandardMaterial(

                "oceanMaterial",

                scene
            );

        material.diffuseColor =
            new BABYLON.Color3(
                0.1,
                0.4,
                0.8
            );

        ocean.material =
            material;
    }

    private static createShip(
        scene: BABYLON.Scene
    ): void {

        const ship =
            BABYLON.MeshBuilder
                .CreateBox(

                    "ship",

                    {

                        width: 20,

                        height: 15,

                        depth: 60
                    },

                    scene
                );

        ship.position.y =
            8;
    }
}
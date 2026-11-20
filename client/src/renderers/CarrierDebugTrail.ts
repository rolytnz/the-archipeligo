import * as BABYLON
from "@babylonjs/core";

import type {
    WorldPosition
}
from "@archipeligo/shared";


interface TrailSample {

    position:
        WorldPosition;

    recordedAtMs:
        number;
}


export class CarrierDebugTrail {

    private static readonly DurationMs =
        30000;

    private static readonly SampleIntervalMs =
        100;

    private static readonly HeightOffsetMeters =
        3;

    private readonly scene:
        BABYLON.Scene;

    private readonly samples:
        TrailSample[] =
            [];

    private line:
        BABYLON.Mesh | null =
            null;

    private elapsedSinceSampleMs =
        0;


    public constructor(
        scene: BABYLON.Scene
    ) {

        this.scene =
            scene;
    }


    public update(
        position: WorldPosition,
        renderOrigin: WorldPosition,
        planetRadiusKm: number,
        deltaMilliseconds: number
    ): void {

        if (
            deltaMilliseconds <=
            0
        ) {

            return;
        }

        this.elapsedSinceSampleMs +=
            deltaMilliseconds;

        if (
            this.elapsedSinceSampleMs <
                CarrierDebugTrail.SampleIntervalMs
        ) {

            return;
        }

        this.elapsedSinceSampleMs =
            this.elapsedSinceSampleMs %
            CarrierDebugTrail.SampleIntervalMs;

        const nowMs =
            performance.now();

        this.samples.push({
            position,
            recordedAtMs:
                nowMs
        });

        this.removeExpiredSamples(
            nowMs
        );

        this.rebuildLine(
            renderOrigin,
            planetRadiusKm
        );
    }


    public rebase(
        renderOrigin: WorldPosition,
        planetRadiusKm: number
    ): void {

        this.rebuildLine(
            renderOrigin,
            planetRadiusKm
        );
    }


    public clear():
        void {

        this.samples.length =
            0;

        this.elapsedSinceSampleMs =
            0;

        this.disposeLine();
    }


    public dispose():
        void {

        this.clear();
    }


    private removeExpiredSamples(
        nowMs: number
    ): void {

        const minimumRecordedAtMs =
            nowMs -
            CarrierDebugTrail.DurationMs;

        while (
            this.samples.length >
                0
        ) {

            const firstSample =
                this.samples[0];

            if (
                !firstSample ||
                firstSample.recordedAtMs >=
                    minimumRecordedAtMs
            ) {

                break;
            }

            this.samples.shift();
        }
    }


    private rebuildLine(
        renderOrigin: WorldPosition,
        planetRadiusKm: number
    ): void {

        this.disposeLine();

        if (
            this.samples.length <
            2
        ) {

            return;
        }

        const points =
            this.samples.map(
                (
                    sample: TrailSample
                ) => {

                    const offset =
                        sample.position
                            .localOffsetFrom(
                                renderOrigin,
                                planetRadiusKm
                            );

                    return new BABYLON.Vector3(
                        offset.eastMeters,
                        CarrierDebugTrail
                            .HeightOffsetMeters,
                        offset.northMeters
                    );
                }
            );

        this.line =
            BABYLON.MeshBuilder
                .CreateTube(
                    "carrierDebugTrail",
                    {
                        path:
                            points,

                        radius:
                            1,

                        tessellation:
                            6,

                        cap:
                            BABYLON.Mesh.CAP_ALL
                    },
                    this.scene
                );

        const material =
            new BABYLON.StandardMaterial(
                "carrierDebugTrailMaterial",
                this.scene
            );

        material.diffuseColor =
            new BABYLON.Color3(
                1,
                0,
                0
            );

        material.emissiveColor =
            new BABYLON.Color3(
                1,
                0,
                0
            );

        this.line.material =
            material;

        this.line.isPickable =
            false;
    }


    private disposeLine():
        void {

        if (
            !this.line
        ) {

            return;
        }

        this.line.material
            ?.dispose();

        this.line.dispose();

        this.line =
            null;
    }
}
import * as BABYLON
from "@babylonjs/core";

import type {
    Region
}
from "@archipeligo/shared";


interface OceanEnvironment {

    deepColor:
        BABYLON.Color3;

    surfaceColor:
        BABYLON.Color3;

    surfaceAlpha:
        number;

    swellHeightMeters:
        number;

    primarySwellLengthMeters:
        number;

    secondarySwellLengthMeters:
        number;

    swellSpeed:
        number;

    surfaceRoughness:
        number;

    surfaceDetailScale:
        number;

    surfaceDriftMetersPerSecond:
        number;

    reflectionStrength:
        number;

    whitecapStrength:
        number;

    depthMeters:
        number;
}


export class OceanRenderer {

    private static readonly SizeMeters =
        20000;

    private static readonly Subdivisions =
        64;

    private readonly deepOcean:
        BABYLON.Mesh;

    private readonly surfaceOcean:
        BABYLON.Mesh;

    private readonly deepMaterial:
        BABYLON.StandardMaterial;

    private readonly surfaceMaterial:
        BABYLON.ShaderMaterial;

    private readonly oceanOffset =
        BABYLON.Vector2.Zero();

    private elapsedSeconds =
        0;


    public constructor(
        scene: BABYLON.Scene,
        region: Region
    ) {

        const environment =
            OceanRenderer.createEnvironment(
                region
            );

        this.deepOcean =
            this.createDeepOcean(
                scene,
                environment
            );

        const deepMaterial =
            this.deepOcean.material;

        if (
            !(
                deepMaterial instanceof
                BABYLON.StandardMaterial
            )
        ) {

            throw new Error(
                "Deep ocean material was not created."
            );
        }

        this.deepMaterial =
            deepMaterial;

        this.surfaceOcean =
            this.createSurfaceOcean(
                scene,
                environment
            );

        const surfaceMaterial =
            this.surfaceOcean.material;

        if (
            !(
                surfaceMaterial instanceof
                BABYLON.ShaderMaterial
            )
        ) {

            throw new Error(
                "Ocean surface material was not created."
            );
        }

        this.surfaceMaterial =
            surfaceMaterial;
    }


    public update(
        position: BABYLON.Vector3,
        deltaMilliseconds: number
    ): void {

        const safeDeltaMilliseconds =
            Math.max(
                0,
                Math.min(
                    deltaMilliseconds,
                    100
                )
            );

        this.elapsedSeconds +=
            safeDeltaMilliseconds /
            1000;

        this.deepOcean.position.x =
            position.x;

        this.deepOcean.position.z =
            position.z;

        this.surfaceOcean.position.x =
            position.x;

        this.surfaceOcean.position.z =
            position.z;

        this.oceanOffset.set(
            position.x,
            position.z
        );

        this.surfaceMaterial.setFloat(
            "time",
            this.elapsedSeconds
        );

        this.surfaceMaterial.setVector2(
            "oceanOffset",
            this.oceanOffset
        );
    }


    public setRegion(
        region: Region
    ): void {

        const environment =
            OceanRenderer.createEnvironment(
                region
            );

        this.applyEnvironment(
            environment
        );
    }


    public dispose():
        void {

        this.deepMaterial.dispose();

        this.surfaceMaterial.dispose();

        this.deepOcean.dispose();

        this.surfaceOcean.dispose();
    }


    private applyEnvironment(
        environment: OceanEnvironment
    ): void {

        this.deepMaterial.diffuseColor =
            environment.deepColor;

        this.deepOcean.position.y =
            -environment.depthMeters;

        this.surfaceMaterial.setColor3(
            "surfaceColor",
            environment.surfaceColor
        );

        this.surfaceMaterial.setFloat(
            "surfaceAlpha",
            environment.surfaceAlpha
        );

        this.surfaceMaterial.setFloat(
            "swellHeight",
            environment.swellHeightMeters
        );

        this.surfaceMaterial.setFloat(
            "primarySwellLength",
            environment.primarySwellLengthMeters
        );

        this.surfaceMaterial.setFloat(
            "secondarySwellLength",
            environment.secondarySwellLengthMeters
        );

        this.surfaceMaterial.setFloat(
            "swellSpeed",
            environment.swellSpeed
        );

        this.surfaceMaterial.setFloat(
            "surfaceRoughness",
            environment.surfaceRoughness
        );

        this.surfaceMaterial.setFloat(
            "surfaceDetailScale",
            environment.surfaceDetailScale
        );

        this.surfaceMaterial.setFloat(
            "surfaceDrift",
            environment.surfaceDriftMetersPerSecond
        );

        this.surfaceMaterial.setFloat(
            "reflectionStrength",
            environment.reflectionStrength
        );

        this.surfaceMaterial.setFloat(
            "whitecapStrength",
            environment.whitecapStrength
        );
    }


    private createDeepOcean(
        scene: BABYLON.Scene,
        environment: OceanEnvironment
    ): BABYLON.Mesh {

        const ocean =
            BABYLON.MeshBuilder
                .CreateGround(
                    "deepOcean",
                    {
                        width:
                            OceanRenderer.SizeMeters,

                        height:
                            OceanRenderer.SizeMeters,

                        subdivisions:
                            1
                    },
                    scene
                );

        ocean.position.y =
            -environment.depthMeters;

        ocean.isPickable =
            false;

        const material =
            new BABYLON.StandardMaterial(
                "deepOceanMaterial",
                scene
            );

        material.diffuseColor =
            environment.deepColor;

        material.specularColor =
            new BABYLON.Color3(
                0.04,
                0.08,
                0.12
            );

        material.alpha =
            0.97;

        material.backFaceCulling =
            false;

        ocean.material =
            material;

        return ocean;
    }


    private createSurfaceOcean(
        scene: BABYLON.Scene,
        environment: OceanEnvironment
    ): BABYLON.Mesh {

        OceanRenderer.registerShaders();

        const ocean =
            BABYLON.MeshBuilder
                .CreateGround(
                    "oceanSurface",
                    {
                        width:
                            OceanRenderer.SizeMeters,

                        height:
                            OceanRenderer.SizeMeters,

                        subdivisions:
                            OceanRenderer.Subdivisions,

                        updatable:
                            false
                    },
                    scene
                );

        ocean.position.y =
            0;

        ocean.isPickable =
            false;

        const material =
            new BABYLON.ShaderMaterial(
                "oceanSurfaceMaterial",
                scene,
                {
                    vertex:
                        "archipeligoOcean",

                    fragment:
                        "archipeligoOcean"
                },
                {
                    attributes: [
                        "position"
                    ],

                    uniforms: [
                        "worldViewProjection",
                        "time",
                        "oceanOffset",
                        "surfaceColor",
                        "surfaceAlpha",
                        "swellHeight",
                        "primarySwellLength",
                        "secondarySwellLength",
                        "swellSpeed",
                        "surfaceRoughness",
                        "surfaceDetailScale",
                        "surfaceDrift",
                        "reflectionStrength",
                        "whitecapStrength"
                    ],

                    needAlphaBlending:
                        true
                }
            );

        material.backFaceCulling =
            false;

        material.alphaMode =
            BABYLON.Constants.ALPHA_COMBINE;

        ocean.material =
            material;

        material.setFloat(
            "time",
            0
        );

        material.setVector2(
            "oceanOffset",
            BABYLON.Vector2.Zero()
        );

        material.setColor3(
            "surfaceColor",
            environment.surfaceColor
        );

        material.setFloat(
            "surfaceAlpha",
            environment.surfaceAlpha
        );

        material.setFloat(
            "swellHeight",
            environment.swellHeightMeters
        );

        material.setFloat(
            "primarySwellLength",
            environment.primarySwellLengthMeters
        );

        material.setFloat(
            "secondarySwellLength",
            environment.secondarySwellLengthMeters
        );

        material.setFloat(
            "swellSpeed",
            environment.swellSpeed
        );

        material.setFloat(
            "surfaceRoughness",
            environment.surfaceRoughness
        );

        material.setFloat(
            "surfaceDetailScale",
            environment.surfaceDetailScale
        );

        material.setFloat(
            "surfaceDrift",
            environment.surfaceDriftMetersPerSecond
        );

        material.setFloat(
            "reflectionStrength",
            environment.reflectionStrength
        );

        material.setFloat(
            "whitecapStrength",
            environment.whitecapStrength
        );

        return ocean;
    }


    private static createEnvironment(
        region: Region
    ): OceanEnvironment {

        const temperature =
            this.clamp01(
                region.climate.temperature
            );

        const moisture =
            this.clamp01(
                region.climate.moisture
            );

        const storminess =
            this.clamp01(
                temperature *
                moisture
            );

        const cold =
            1 -
            temperature;

        const calmDeep =
            new BABYLON.Color3(
                0.008,
                0.075 +
                    temperature *
                    0.065,
                0.18 +
                    cold *
                    0.10
            );

        const stormDeep =
            new BABYLON.Color3(
                0.006,
                0.035,
                0.085
            );

        const calmSurface =
            new BABYLON.Color3(
                0.018,
                0.19 +
                    temperature *
                    0.075,
                0.34 +
                    cold *
                    0.12
            );

        const stormSurface =
            new BABYLON.Color3(
                0.025,
                0.085,
                0.14
            );

        return {

            deepColor:
                BABYLON.Color3.Lerp(
                    calmDeep,
                    stormDeep,
                    storminess
                ),

            surfaceColor:
                BABYLON.Color3.Lerp(
                    calmSurface,
                    stormSurface,
                    storminess
                ),

            surfaceAlpha:
                this.mix(
                    0.24,
                    0.42,
                    storminess
                ),

            swellHeightMeters:
                this.mix(
                    0.8,
                    8,
                    storminess
                ),

            primarySwellLengthMeters:
                this.mix(
                    2400,
                    1100,
                    storminess
                ),

            secondarySwellLengthMeters:
                this.mix(
                    1250,
                    600,
                    storminess
                ),


            //
            // Phase speed for the broad geometric
            // swells, in radians per second.
            //

            swellSpeed:
                this.mix(
                    0.42,
                    1.40,
                    storminess
                ),

            surfaceRoughness:
                this.mix(
                    0.54,
                    1.35,
                    storminess
                ),

            surfaceDetailScale:
                this.mix(
                    0.80,
                    1.25,
                    storminess
                ),


            //
            // Translation speed of the visible
            // procedural normal field.
            //
            // This gives the ocean obvious ambient
            // motion even when the carrier is still.
            //

            surfaceDriftMetersPerSecond:
                this.mix(
                    1.5,
                    4,
                    storminess
                ),

            reflectionStrength:
                this.mix(
                    0.60,
                    0.80,
                    storminess
                ),

            whitecapStrength:
                this.mix(
                    0.08,
                    0.90,
                    storminess *
                        moisture
                ),

            depthMeters:
                this.mix(
                    4,
                    10,
                    storminess
                )
        };
    }


    private static registerShaders():
        void {

        const shaderStore =
            BABYLON.Effect.ShadersStore;


        shaderStore[
            "archipeligoOceanVertexShader"
        ] =
            `
            precision highp float;

            attribute vec3 position;

            uniform mat4 worldViewProjection;

            uniform float time;
            uniform vec2 oceanOffset;

            uniform float swellHeight;
            uniform float primarySwellLength;
            uniform float secondarySwellLength;
            uniform float swellSpeed;

            varying float vSwell;
            varying vec2 vOceanPosition;

            const float PI =
                3.141592653589793;


            void main(void)
            {
                vec3 p =
                    position;

                vec2 oceanPosition =
                    p.xz +
                    oceanOffset;

                vec2 primaryDirection =
                    normalize(
                        vec2(
                            1.0,
                            0.42
                        )
                    );

                vec2 secondaryDirection =
                    normalize(
                        vec2(
                            -0.38,
                            1.0
                        )
                    );

                float primaryPhase =
                    dot(
                        oceanPosition,
                        primaryDirection
                    ) *
                    (
                        2.0 *
                        PI /
                        primarySwellLength
                    )
                    +
                    time *
                    swellSpeed;

                float secondaryPhase =
                    dot(
                        oceanPosition,
                        secondaryDirection
                    ) *
                    (
                        2.0 *
                        PI /
                        secondarySwellLength
                    )
                    -
                    time *
                    swellSpeed *
                    1.38;

                float primarySwell =
                    sin(
                        primaryPhase
                    );

                float secondarySwell =
                    sin(
                        secondaryPhase
                    );

                float combinedSwell =
                    primarySwell *
                    0.76
                    +
                    secondarySwell *
                    0.24;

                p.y +=
                    combinedSwell *
                    swellHeight;

                vSwell =
                    combinedSwell;

                vOceanPosition =
                    oceanPosition;

                gl_Position =
                    worldViewProjection *
                    vec4(
                        p,
                        1.0
                    );
            }
            `;


        shaderStore[
            "archipeligoOceanFragmentShader"
        ] =
            `
            precision highp float;

            uniform float time;

            uniform float swellHeight;
            uniform float primarySwellLength;
            uniform float secondarySwellLength;
            uniform float swellSpeed;

            uniform float surfaceRoughness;
            uniform float surfaceDetailScale;
            uniform float surfaceDrift;
            uniform float reflectionStrength;
            uniform float whitecapStrength;

            uniform vec3 surfaceColor;
            uniform float surfaceAlpha;

            varying float vSwell;
            varying vec2 vOceanPosition;

            const float PI =
                3.141592653589793;


            vec2 gradientDirection(
                vec2 cell
            )
            {
                float angle =
                    fract(
                        sin(
                            dot(
                                cell,
                                vec2(
                                    127.1,
                                    311.7
                                )
                            )
                        ) *
                        43758.5453123
                    ) *
                    2.0 *
                    PI;

                return vec2(
                    cos(
                        angle
                    ),
                    sin(
                        angle
                    )
                );
            }


            vec2 fadeQuintic(
                vec2 value
            )
            {
                return
                    value *
                    value *
                    value *
                    (
                        value *
                        (
                            value *
                            6.0
                            -
                            15.0
                        )
                        +
                        10.0
                    );
            }


            float gradientNoise(
                vec2 position
            )
            {
                vec2 cell =
                    floor(
                        position
                    );

                vec2 local =
                    fract(
                        position
                    );

                vec2 fade =
                    fadeQuintic(
                        local
                    );

                float lowerLeft =
                    dot(
                        gradientDirection(
                            cell
                        ),
                        local
                    );

                float lowerRight =
                    dot(
                        gradientDirection(
                            cell +
                            vec2(
                                1.0,
                                0.0
                            )
                        ),
                        local -
                            vec2(
                                1.0,
                                0.0
                            )
                    );

                float upperLeft =
                    dot(
                        gradientDirection(
                            cell +
                            vec2(
                                0.0,
                                1.0
                            )
                        ),
                        local -
                            vec2(
                                0.0,
                                1.0
                            )
                    );

                float upperRight =
                    dot(
                        gradientDirection(
                            cell +
                            vec2(
                                1.0,
                                1.0
                            )
                        ),
                        local -
                            vec2(
                                1.0,
                                1.0
                            )
                    );

                float lower =
                    mix(
                        lowerLeft,
                        lowerRight,
                        fade.x
                    );

                float upper =
                    mix(
                        upperLeft,
                        upperRight,
                        fade.x
                    );

                return mix(
                    lower,
                    upper,
                    fade.y
                );
            }


            float oceanSurfaceField(
                vec2 oceanPosition
            )
            {
                vec2 westwardMotion =
                    vec2(
                        -1.0,
                        0.0
                    ) *
                    time *
                    surfaceDrift;

                vec2 slowPosition =
                    oceanPosition
                    -
                    westwardMotion;

                vec2 crossPosition =
                    oceanPosition
                    -
                    westwardMotion *
                        0.72;

                vec2 broadCoordinate =
                    vec2(
                        slowPosition.x *
                            0.0040
                        +
                        slowPosition.y *
                            0.0015,

                        slowPosition.x *
                            -0.0010
                        +
                        slowPosition.y *
                            0.0070
                    ) *
                    surfaceDetailScale;

                vec2 mediumCoordinate =
                    vec2(
                        crossPosition.x *
                            -0.0075
                        +
                        crossPosition.y *
                            0.0140,

                        crossPosition.x *
                            0.0180
                        +
                        crossPosition.y *
                            0.0040
                    ) *
                    surfaceDetailScale;

                vec2 finePosition =
                    oceanPosition
                    -
                    westwardMotion *
                        1.18;

                vec2 fineCoordinate =
                    vec2(
                        finePosition.x *
                            0.0460
                        +
                        finePosition.y *
                            0.0170,

                        finePosition.x *
                            -0.0130
                        +
                        finePosition.y *
                            0.0610
                    ) *
                    surfaceDetailScale;

                float broad =
                    gradientNoise(
                        broadCoordinate
                    );

                float medium =
                    gradientNoise(
                        mediumCoordinate
                    );

                float fine =
                    gradientNoise(
                        fineCoordinate
                    );

                return
                    broad *
                        0.54
                    +
                    medium *
                        0.31
                    +
                    fine *
                        0.15;
            }

            float foamBreakupField(
                vec2 oceanPosition
            )
            {
                //
                // Foam follows the same persistent
                // east-to-west direction as the visible
                // procedural ocean surface.
                //

                vec2 westwardFoamMotion =
                    vec2(
                        -1.0,
                        0.0
                    ) *
                    time *
                    surfaceDrift *
                    0.74;

                vec2 foamPosition =
                    oceanPosition -
                    westwardFoamMotion;

                vec2 primaryCoordinate =
                    vec2(
                        foamPosition.x *
                            0.012
                        +
                        foamPosition.y *
                            0.003,

                        foamPosition.x *
                            -0.002
                        +
                        foamPosition.y *
                            0.023
                    );

                vec2 secondaryPosition =
                    oceanPosition -
                    westwardFoamMotion *
                        1.17;

                vec2 secondaryCoordinate =
                    vec2(
                        secondaryPosition.x *
                            -0.019
                        +
                        secondaryPosition.y *
                            0.011,

                        secondaryPosition.x *
                            0.008
                        +
                        secondaryPosition.y *
                            0.031
                    );

                float primaryFoam =
                    gradientNoise(
                        primaryCoordinate
                    );

                float secondaryFoam =
                    gradientNoise(
                        secondaryCoordinate
                    );

                return
                    primaryFoam *
                        0.68
                    +
                    secondaryFoam *
                        0.32;
            }

            void main(void)
            {
                vec2 primaryDirection =
                    normalize(
                        vec2(
                            1.0,
                            0.42
                        )
                    );

                vec2 secondaryDirection =
                    normalize(
                        vec2(
                            -0.38,
                            1.0
                        )
                    );

                float primaryFrequency =
                    2.0 *
                    PI /
                    primarySwellLength;

                float secondaryFrequency =
                    2.0 *
                    PI /
                    secondarySwellLength;

                float primaryPhase =
                    dot(
                        vOceanPosition,
                        primaryDirection
                    ) *
                    primaryFrequency
                    +
                    time *
                    swellSpeed;

                float secondaryPhase =
                    dot(
                        vOceanPosition,
                        secondaryDirection
                    ) *
                    secondaryFrequency
                    -
                    time *
                    swellSpeed *
                    1.38;

                float primarySlope =
                    cos(
                        primaryPhase
                    ) *
                    primaryFrequency *
                    swellHeight *
                    0.76;

                float secondarySlope =
                    cos(
                        secondaryPhase
                    ) *
                    secondaryFrequency *
                    swellHeight *
                    0.24;

                float slopeX =
                    primarySlope *
                        primaryDirection.x
                    +
                    secondarySlope *
                        secondaryDirection.x;

                float slopeZ =
                    primarySlope *
                        primaryDirection.y
                    +
                    secondarySlope *
                        secondaryDirection.y;


                float sampleDistance =
                    1.25;

                float centreSurface =
                    oceanSurfaceField(
                        vOceanPosition
                    );

                float eastSurface =
                    oceanSurfaceField(
                        vOceanPosition +
                        vec2(
                            sampleDistance,
                            0.0
                        )
                    );

                float northSurface =
                    oceanSurfaceField(
                        vOceanPosition +
                        vec2(
                            0.0,
                            sampleDistance
                        )
                    );

                float proceduralSlopeX =
                    (
                        eastSurface -
                        centreSurface
                    ) /
                    sampleDistance;

                float proceduralSlopeZ =
                    (
                        northSurface -
                        centreSurface
                    ) /
                    sampleDistance;

                float roughnessScale =
                    34.0 *
                    surfaceRoughness;

                slopeX +=
                    proceduralSlopeX *
                    roughnessScale;

                slopeZ +=
                    proceduralSlopeZ *
                    roughnessScale;

                vec3 waveNormal =
                    normalize(
                        vec3(
                            -slopeX,
                            1.0,
                            -slopeZ
                        )
                    );


                vec3 lightDirection =
                    normalize(
                        vec3(
                            -0.42,
                            0.82,
                            -0.31
                        )
                    );

                float diffuse =
                    max(
                        dot(
                            waveNormal,
                            lightDirection
                        ),
                        0.0
                    );

                float lighting =
                    0.20
                    +
                    diffuse *
                    0.92;


                vec3 skyDirection =
                    normalize(
                        vec3(
                            0.18,
                            1.0,
                            0.10
                        )
                    );

                float skyAlignment =
                    max(
                        dot(
                            waveNormal,
                            skyDirection
                        ),
                        0.0
                    );

                float broadReflection =
                    pow(
                        skyAlignment,
                        6.0
                    );

                float sharpReflection =
                    pow(
                        skyAlignment,
                        30.0
                    );

                float reflection =
                    clamp(
                        broadReflection *
                            0.48
                        +
                        sharpReflection *
                            1.05,
                        0.0,
                        1.0
                    ) *
                    reflectionStrength;


                float surfaceTilt =
                    1.0
                    -
                    clamp(
                        waveNormal.y,
                        0.0,
                        1.0
                    );

                float trough =
                    1.0
                    -
                    smoothstep(
                        -0.72,
                        0.28,
                        vSwell
                    );

                float darkening =
                    clamp(
                        surfaceTilt *
                            0.58
                        +
                        trough *
                            0.12,
                        0.0,
                        0.64
                    );


                vec3 litWater =
                    surfaceColor *
                    lighting;

                litWater *=
                    1.0
                    -
                    darkening;


                vec3 skyColor =
                    vec3(
                        0.58,
                        0.80,
                        0.96
                    );

                vec3 reflectedWater =
                    mix(
                        litWater,
                        skyColor,
                        reflection
                    );

                reflectedWater *=
                    1.0
                    +
                    centreSurface *
                        0.075;


                //
                // Broken whitecaps.
                //
                // Foam needs all three:
                //
                // 1. Raised broad swell.
                // 2. Locally tilted/rough surface.
                // 3. Irregular animated breakup mask.
                //

                float raisedCrest =
                    smoothstep(
                        0.46,
                        0.92,
                        vSwell
                    );

                float steepSurface =
                    smoothstep(
                        0.025,
                        0.16,
                        surfaceTilt
                    );

                float foamNoise =
                    foamBreakupField(
                        vOceanPosition
                    );

                float foamBreakup =
                    smoothstep(
                        -0.10,
                        0.24,
                        foamNoise
                    );

                float foamEdge =
                    smoothstep(
                        0.08,
                        0.34,
                        abs(
                            proceduralSlopeX
                        )
                        +
                        abs(
                            proceduralSlopeZ
                        )
                    );

                float foam =
                    raisedCrest *
                    mix(
                        0.16,
                        1.0,
                        steepSurface
                    ) *
                    mix(
                        0.32,
                        1.0,
                        foamEdge
                    ) *
                    foamBreakup *
                    whitecapStrength;

                foam =
                    clamp(
                        foam,
                        0.0,
                        0.82
                    );


                vec3 foamColor =
                    vec3(
                        0.91,
                        0.97,
                        1.0
                    );

                vec3 finalColor =
                    mix(
                        reflectedWater,
                        foamColor,
                        foam
                    );

                float alpha =
                    min(
                        0.92,
                        surfaceAlpha
                        +
                        reflection *
                            0.14
                        +
                        foam *
                            0.30
                    );

                gl_FragColor =
                    vec4(
                        finalColor,
                        alpha
                    );
            }
            `;
    }

    private static clamp01(
        value: number
    ): number {

        return Math.max(
            0,
            Math.min(
                1,
                value
            )
        );
    }


    private static mix(
        from: number,
        to: number,
        amount: number
    ): number {

        return from +
            (
                to -
                from
            ) *
            amount;
    }
}
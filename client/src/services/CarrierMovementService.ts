import {
    WorldPosition
}
from "@archipeligo/shared";

import type {
    CarrierState
}
from "@archipeligo/shared";

import type {
    CarrierInput
}
from "./CarrierInputService.js";


export class CarrierMovementService {

    private static readonly MaxSpeedKmH =
        1000;

    private static readonly MaxReverseSpeedKmH =
        50;

    private static readonly ManoeuvringSpeedKmH =
        50;

    private static readonly ManoeuvringAccelerationKmHPerSecond =
        25;

    private static readonly TransitAccelerationKmHPerSecond =
        200;

    private static readonly ManoeuvringDecelerationKmHPerSecond =
        25;

    private static readonly TransitDecelerationKmHPerSecond =
        200;

    private static readonly ManoeuvringDampingKmHPerSecond =
        5;

    private static readonly MaxLateralSpeedKmH =
        25;

    private static readonly LateralAccelerationKmHPerSecond =
        20;

    private static readonly LateralDecelerationKmHPerSecond =
        35;

    private static readonly SpinDegreesPerSecond =
        15;

    private static readonly MinTurnRadiusMeters =
        150;

    private static readonly TurnRadiusFactor =
        0.44;


    public static update(
        state: CarrierState,
        input: CarrierInput,
        deltaSeconds: number,
        planetRadiusKm: number
    ): CarrierState {

        const speedKmH =
            this.updateSpeed(
                state.speedKmH,
                input,
                deltaSeconds
            );

        const manoeuvring =
            Math.abs(
                speedKmH
            ) <
            this.ManoeuvringSpeedKmH;

        const lateralSpeedKmH =
            this.updateLateralSpeed(
                state.lateralSpeedKmH,
                input,
                manoeuvring,
                deltaSeconds
            );

        const heading =
            this.updateHeading(
                state.heading,
                speedKmH,
                input,
                manoeuvring,
                deltaSeconds
            );

        const forwardDistanceKm =
            speedKmH *
            deltaSeconds /
            3600;

        let position =
            state.position.moved(
                heading,
                forwardDistanceKm,
                planetRadiusKm
            );

        const lateralDistanceKm =
            lateralSpeedKmH *
            deltaSeconds /
            3600;

        if (
            lateralDistanceKm !==
                0
        ) {

            const lateralHeading =
                WorldPosition.normalizeBearing(
                    heading +
                    90
                );

            position =
                position.moved(
                    lateralHeading,
                    lateralDistanceKm,
                    planetRadiusKm
                );
        }

        return {
            position,
            heading,
            speedKmH,
            lateralSpeedKmH
        };
    }


    private static updateSpeed(
        speedKmH: number,
        input: CarrierInput,
        deltaSeconds: number
    ): number {

        let newSpeed =
            speedKmH;

        if (
            input.forward &&
            !input.backward
        ) {

            const acceleration =
                speedKmH >=
                    this.ManoeuvringSpeedKmH
                    ? this.TransitAccelerationKmHPerSecond
                    : this.ManoeuvringAccelerationKmHPerSecond;

            newSpeed +=
                acceleration *
                deltaSeconds;
        }
        else if (
            input.backward &&
            !input.forward
        ) {

            const deceleration =
                speedKmH >
                    this.ManoeuvringSpeedKmH
                    ? this.TransitDecelerationKmHPerSecond
                    : this.ManoeuvringDecelerationKmHPerSecond;

            newSpeed -=
                deceleration *
                deltaSeconds;
        }
        else if (
            Math.abs(
                speedKmH
            ) <
                this.ManoeuvringSpeedKmH
        ) {

            newSpeed =
                this.moveTowards(
                    speedKmH,
                    0,
                    this.ManoeuvringDampingKmHPerSecond *
                        deltaSeconds
                );
        }

        return Math.max(
            -this.MaxReverseSpeedKmH,
            Math.min(
                this.MaxSpeedKmH,
                newSpeed
            )
        );
    }


    private static updateLateralSpeed(
        lateralSpeedKmH: number,
        input: CarrierInput,
        manoeuvring: boolean,
        deltaSeconds: number
    ): number {

        if (
            !manoeuvring
        ) {

            return this.moveTowards(
                lateralSpeedKmH,
                0,
                this.LateralDecelerationKmHPerSecond *
                    deltaSeconds
            );
        }

        let lateralInput =
            0;

        if (
            input.left &&
            !input.right
        ) {

            lateralInput =
                -1;
        }

        if (
            input.right &&
            !input.left
        ) {

            lateralInput =
                1;
        }

        if (
            lateralInput ===
                0
        ) {

            return this.moveTowards(
                lateralSpeedKmH,
                0,
                this.ManoeuvringDampingKmHPerSecond *
                    deltaSeconds
            );
        }

        const targetSpeedKmH =
            lateralInput *
            this.MaxLateralSpeedKmH;

        return this.moveTowards(
            lateralSpeedKmH,
            targetSpeedKmH,
            this.LateralAccelerationKmHPerSecond *
                deltaSeconds
        );
    }


    private static updateHeading(
        heading: number,
        speedKmH: number,
        input: CarrierInput,
        manoeuvring: boolean,
        deltaSeconds: number
    ): number {

        if (
            manoeuvring
        ) {

            return this.updateManoeuvringHeading(
                heading,
                input,
                deltaSeconds
            );
        }

        return this.updateUnderwayHeading(
            heading,
            speedKmH,
            input,
            deltaSeconds
        );
    }


    private static updateManoeuvringHeading(
        heading: number,
        input: CarrierInput,
        deltaSeconds: number
    ): number {

        let spinInput =
            0;

        if (
            input.spinLeft &&
            !input.spinRight
        ) {

            spinInput =
                -1;
        }

        if (
            input.spinRight &&
            !input.spinLeft
        ) {

            spinInput =
                1;
        }

        if (
            spinInput ===
                0
        ) {

            return heading;
        }

        const headingChange =
            this.SpinDegreesPerSecond *
            spinInput *
            deltaSeconds;

        return WorldPosition.normalizeBearing(
            heading +
            headingChange
        );
    }


    private static updateUnderwayHeading(
        heading: number,
        speedKmH: number,
        input: CarrierInput,
        deltaSeconds: number
    ): number {

        if (
            speedKmH <=
                0
        ) {

            return heading;
        }

        let turnInput =
            0;

        if (
            input.left &&
            !input.right
        ) {

            turnInput =
                -1;
        }

        if (
            input.right &&
            !input.left
        ) {

            turnInput =
                1;
        }

        if (
            turnInput ===
                0
        ) {

            return heading;
        }

        const speedMetersPerSecond =
            speedKmH /
            3.6;

        const turnRadiusMeters =
            this.MinTurnRadiusMeters +
            this.TurnRadiusFactor *
            speedMetersPerSecond *
            speedMetersPerSecond;

        const turnRateRadiansPerSecond =
            speedMetersPerSecond /
            turnRadiusMeters;

        const turnRateDegreesPerSecond =
            turnRateRadiansPerSecond *
            180 /
            Math.PI;

        const headingChange =
            turnRateDegreesPerSecond *
            turnInput *
            deltaSeconds;

        return WorldPosition.normalizeBearing(
            heading +
            headingChange
        );
    }


    private static moveTowards(
        current: number,
        target: number,
        maximumChange: number
    ): number {

        if (
            current <
                target
        ) {

            return Math.min(
                current +
                    maximumChange,
                target
            );
        }

        if (
            current >
                target
        ) {

            return Math.max(
                current -
                    maximumChange,
                target
            );
        }

        return target;
    }
}
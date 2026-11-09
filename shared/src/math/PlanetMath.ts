import {
    PlanetConstants,
}
from "../config/index.js";

import {
    WorldPosition
}
from "../models/index.js";

import type {
    Vector3
}
from "./Vector3.js";

export class PlanetMath {

    /**
     * Convert a WorldPosition to
     * Cartesian coordinates.
     */
    public static toCartesian(
        position: WorldPosition
    ): Vector3 {

        const latitude =
            this.toRadians(
                position.elevation
            );

        const longitude =
            this.toRadians(
                position.bearing
            );

        const radius =
            PlanetConstants.RadiusKm;

        return {

            x:
                radius *
                Math.cos(latitude) *
                Math.cos(longitude),

            y:
                radius *
                Math.cos(latitude) *
                Math.sin(longitude),

            z:
                radius *
                Math.sin(latitude)
        };
    }

    /**
     * Convert Cartesian coordinates
     * back into a WorldPosition.
     */
    public static fromCartesian(
        point: Vector3
    ): WorldPosition {

        const radius =
            Math.sqrt(

                point.x * point.x +

                point.y * point.y +

                point.z * point.z
            );

        const elevation =
            this.toDegrees(

                Math.asin(
                    point.z / radius
                )
            );

        let bearing =
            this.toDegrees(

                Math.atan2(
                    point.y,
                    point.x
                )
            );

        if (bearing < 0) {

            bearing += 360;
        }

        return new WorldPosition(

            bearing,

            elevation
        );
    }

    /**
     * Convert a normalized
     * unit-sphere vector into
     * a WorldPosition.
     */
    public static fromUnitVector(
        vector: Vector3
    ): WorldPosition {

        return this.fromCartesian({

            x:
                vector.x *
                PlanetConstants.RadiusKm,

            y:
                vector.y *
                PlanetConstants.RadiusKm,

            z:
                vector.z *
                PlanetConstants.RadiusKm
        });
    }

    /**
     * Unit vector describing a
     * position on the surface.
     */
    public static toUnitVector(
        position: WorldPosition
    ): Vector3 {

        const latitude =
            this.toRadians(
                position.elevation
            );

        const longitude =
            this.toRadians(
                position.bearing
            );

        return {

            x:
                Math.cos(latitude) *
                Math.cos(longitude),

            y:
                Math.cos(latitude) *
                Math.sin(longitude),

            z:
                Math.sin(latitude)
        };
    }

    /**
     * Dot-product similarity.
     */
    public static dotSimilarity(
        a: WorldPosition,
        b: WorldPosition
    ): number {

        const av =
            this.toUnitVector(
                a
            );

        const bv =
            this.toUnitVector(
                b
            );

        return (

            av.x * bv.x +

            av.y * bv.y +

            av.z * bv.z
        );
    }

    /**
     * Great-circle distance
     * in radians.
     */
    public static angularDistance(
        a: WorldPosition,
        b: WorldPosition
    ): number {

        const dot =
            this.dotSimilarity(
                a,
                b
            );

        return Math.acos(

            Math.max(
                -1,
                Math.min(
                    1,
                    dot
                )
            )
        );
    }

    /**
     * Great-circle distance
     * in kilometres.
     */
    public static distanceKm(
        a: WorldPosition,
        b: WorldPosition
    ): number {

        return (

            PlanetConstants.RadiusKm *

            this.angularDistance(
                a,
                b
            )
        );
    }

    /**
     * Gaussian influence.
     *
     * Returns a value between 0 and 1.
     */
    public static gaussianInfluence(
        position: WorldPosition,
        center: WorldPosition,
        sigmaDegrees = 15
    ): number {

        const distanceDegrees =
            this.toDegrees(

                this.angularDistance(
                    position,
                    center
                )
            );

        return Math.exp(

            -(
                distanceDegrees *
                distanceDegrees
            ) /

            (
                2 *
                sigmaDegrees *
                sigmaDegrees
            )
        );
    }

    private static toRadians(
        degrees: number
    ): number {

        return (

            degrees *

            Math.PI

        ) / 180;
    }

    private static toDegrees(
        radians: number
    ): number {

        return (

            radians *

            180

        ) / Math.PI;
    }
}
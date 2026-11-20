export interface WorldPositionOffset {

    /**
     * Distance east of the origin.
     *
     * Negative values are west.
     */
    eastMeters: number;

    /**
     * Distance north of the origin.
     *
     * Negative values are south.
     */
    northMeters: number;
}

export class WorldPosition {

    constructor(

        public readonly bearing:
            number,

        public readonly elevation:
            number,
    ) {

        if (
            bearing < 0 ||
            bearing >= 360
        ) {

            throw new Error(
                `Invalid bearing: ${bearing}`
            );
        }

        if (
            elevation < -90 ||
            elevation > 90
        ) {

            throw new Error(
                `Invalid elevation: ${elevation}`
            );
        }
    }

    public toCartesian(): {
        x: number;
        y: number;
        z: number;
    } {

        const latitude =
            this.elevation *
            Math.PI /
            180;

        const longitude =
            this.bearing *
            Math.PI /
            180;

        return {

            x:
                Math.cos(
                    latitude
                ) *
                Math.cos(
                    longitude
                ),

            y:
                Math.sin(
                    latitude
                ),

            z:
                Math.cos(
                    latitude
                ) *
                Math.sin(
                    longitude
                )
        };
    }

    public angularDistanceTo(
        other: WorldPosition
    ): number {

        const lat1 =
            this.elevation *
            Math.PI /
            180;

        const lat2 =
            other.elevation *
            Math.PI /
            180;

        const lon1 =
            this.bearing *
            Math.PI /
            180;

        const lon2 =
            other.bearing *
            Math.PI /
            180;

        const cosAngle =

            Math.sin(
                lat1
            ) *
            Math.sin(
                lat2
            )

            +

            Math.cos(
                lat1
            ) *
            Math.cos(
                lat2
            ) *
            Math.cos(
                lon1 - lon2
            );

        const angle =
            Math.acos(

                Math.max(
                    -1,
                    Math.min(
                        1,
                        cosAngle
                    )
                )
            );

        return (
            angle *
            180
        ) / Math.PI;
    }

    public localOffsetFrom(
        origin: WorldPosition,
        radiusKm: number
    ): WorldPositionOffset {

        if (
            radiusKm <=
            0
        ) {

            throw new Error(
                `Invalid radius: ${radiusKm}`
            );
        }

        const originLatitude =
            origin.elevation *
            Math.PI /
            180;

        const targetLatitude =
            this.elevation *
            Math.PI /
            180;

        const originLongitude =
            origin.bearing *
            Math.PI /
            180;

        const targetLongitude =
            this.bearing *
            Math.PI /
            180;

        const longitudeDelta =
            targetLongitude -
            originLongitude;

        const angularDistanceDegrees =
            origin.angularDistanceTo(
                this
            );

        const distanceMeters =
            angularDistanceDegrees *
            Math.PI /
            180 *
            radiusKm *
            1000;

        if (
            distanceMeters ===
            0
        ) {

            return {
                eastMeters:
                    0,

                northMeters:
                    0
            };
        }

        const initialHeadingRadians =
            Math.atan2(

                Math.sin(
                    longitudeDelta
                ) *
                Math.cos(
                    targetLatitude
                ),

                Math.cos(
                    originLatitude
                ) *
                Math.sin(
                    targetLatitude
                )
                -
                Math.sin(
                    originLatitude
                ) *
                Math.cos(
                    targetLatitude
                ) *
                Math.cos(
                    longitudeDelta
                )
            );

        return {
            eastMeters:
                Math.sin(
                    initialHeadingRadians
                ) *
                distanceMeters,

            northMeters:
                Math.cos(
                    initialHeadingRadians
                ) *
                distanceMeters
        };
    }

    public static fromCartesian(
        x: number,
        y: number,
        z: number
    ): WorldPosition {

        const length =
            Math.sqrt(

                x * x +

                y * y +

                z * z
            );

        x /= length;
        y /= length;
        z /= length;

        const latitude =
            Math.asin(
                y
            ) *
            180 /
            Math.PI;

        let longitude =
            Math.atan2(
                z,
                x
            ) *
            180 /
            Math.PI;

        longitude =
            WorldPosition
                .normalizeBearing(
                    longitude
                );

        return new WorldPosition(

            longitude,

            latitude
        );
    }

    public static normalizeBearing(
        bearing: number
    ): number {

        return (
            (
                bearing % 360
            ) +
            360
        ) % 360;
    }

    public static shortestBearingDelta(
        fromBearing: number,
        toBearing: number
    ): number {

        return (
            (
                (
                    toBearing -
                    fromBearing +
                    540
                ) % 360
            ) - 180
        );
    }

    public bearingDeltaTo(
        other: WorldPosition
    ): number {

        return WorldPosition
            .shortestBearingDelta(
                this.bearing,
                other.bearing
            );
    }

    public moved(
        heading: number,
        distanceKm: number,
        radiusKm: number
    ): WorldPosition {

        if (
            radiusKm <= 0
        ) {

            throw new Error(
                `Invalid radius: ${radiusKm}`
            );
        }

        const angularDistance =
            distanceKm /
            radiusKm;

        const bearing =
            WorldPosition.normalizeBearing(
                heading
            ) *
            Math.PI /
            180;

        const latitude =
            this.elevation *
            Math.PI /
            180;

        const longitude =
            this.bearing *
            Math.PI /
            180;

        const destinationLatitude =
            Math.asin(
                Math.sin(
                    latitude
                ) *
                Math.cos(
                    angularDistance
                )
                +
                Math.cos(
                    latitude
                ) *
                Math.sin(
                    angularDistance
                ) *
                Math.cos(
                    bearing
                )
            );

        const destinationLongitude =
            longitude +
            Math.atan2(
                Math.sin(
                    bearing
                ) *
                Math.sin(
                    angularDistance
                ) *
                Math.cos(
                    latitude
                ),
                Math.cos(
                    angularDistance
                )
                -
                Math.sin(
                    latitude
                ) *
                Math.sin(
                    destinationLatitude
                )
            );

        return new WorldPosition(
            WorldPosition.normalizeBearing(
                destinationLongitude *
                180 /
                Math.PI
            ),
            destinationLatitude *
            180 /
            Math.PI
        );
    }

}


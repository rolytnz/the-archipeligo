// CarrierRideController.ts
// CREATED: 2026-12-02 08:45 NZDT

//
// Turns carrier speed into a 0-1 ride
// height for Carrier.setRideHeight():
// 0 = hullborne (sitting at the hull line),
// 1 = foilborne.
//
// Lift band: 50 km/h (starts to rise) to
// 150 km/h (fully up). Height follows speed
// alone, so speeding up and slowing down
// trace the same curve.
//
// Transit acceleration is 200 km/h/s, so
// speed crosses the band in ~0.5 s. The
// value is rate-limited so the rise and
// settle are visible, and eased so both
// ends start and stop gently.
//

const LiftStartKmH =
    50;

const LiftFullKmH =
    150;

//
// Seconds for a full 0 -> 1 rise and a
// full 1 -> 0 settle. Set both to 0 to
// follow speed with no lag.
//
const RiseSeconds =
    2.0;

const SettleSeconds =
    1.5;


export class CarrierRideController {

    //
    // Linear progress through the lift
    // band (0-1), before easing.
    //
    private progress:
        number;

    public constructor(
        initialSpeedKmH: number
    ) {

        //
        // No animation on load: start at the
        // height the current speed implies.
        //
        this.progress =
            CarrierRideController.targetProgress(
                initialSpeedKmH
            );
    }

    //
    // Advance by one frame. Returns the eased
    // ride height to pass to setRideHeight().
    //
    public update(
        speedKmH: number,
        deltaSeconds: number
    ): number {

        const target =
            CarrierRideController.targetProgress(
                speedKmH
            );

        const rising =
            target >
                this.progress;

        const seconds =
            rising
                ? RiseSeconds
                : SettleSeconds;

        if (
            seconds <= 0
        ) {

            this.progress =
                target;
        }
        else {

            const maximumChange =
                deltaSeconds /
                seconds;

            this.progress =
                rising
                    ? Math.min(
                        this.progress +
                        maximumChange,
                        target
                    )
                    : Math.max(
                        this.progress -
                        maximumChange,
                        target
                    );
        }

        return this.rideHeight;
    }

    public get rideHeight():
        number {

        return CarrierRideController.smoothstep(
            this.progress
        );
    }

    //
    // Reverse speeds are below the band, so
    // the carrier never lifts going astern.
    //
    private static targetProgress(
        speedKmH: number
    ): number {

        const t =
            (
                speedKmH -
                LiftStartKmH
            ) /
            (
                LiftFullKmH -
                LiftStartKmH
            );

        return Math.min(
            1,
            Math.max(
                0,
                t
            )
        );
    }

    private static smoothstep(
        t: number
    ): number {

        return t *
            t *
            (
                3 -
                2 *
                t
            );
    }
}

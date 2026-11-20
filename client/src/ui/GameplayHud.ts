import type {
    CarrierState
}
from "@archipeligo/shared";


type CompassLabelMode =
    "direction" |
    "degrees";


interface CompassTick {

    element:
        HTMLDivElement;

    label:
        HTMLSpanElement;
}


export class GameplayHud {

    private static readonly CompassSpanDegrees =
        90;

    private static readonly MajorIntervalDegrees =
        45;

    private static readonly MinorIntervalDegrees =
        11.25;

    private static readonly TickCount =
        11;

    private static readonly DirectionLabels = [
        "N",
        "NE",
        "E",
        "SE",
        "S",
        "SW",
        "W",
        "NW"
    ] as const;


    private static readonly MinimumSpeedKmH =
        -50;

    private static readonly MaximumDisplayedSpeedKmH =
        500;

    private static readonly SpeedTickIntervalKmH =
        25;

    private static readonly SpeedLabelIntervalKmH =
        100;

    private static readonly SpeedMediumIntervalKmH =
        50;

    private static readonly ManoeuvringSpeedKmH =
        50;

    private static readonly SpeedVisibilityThresholdKmH =
        0.05;


    private static element:
        HTMLDivElement | null =
            null;

    private static ticks:
        CompassTick[] =
            [];

    private static headingValue:
        HTMLSpanElement | null =
            null;

    private static labelMode:
        CompassLabelMode =
            "direction";

    private static visible =
        false;

    private static speedGauge:
        HTMLDivElement | null =
            null;

    private static speedIndicator:
        HTMLDivElement | null =
            null;


    public static initialize():
        void {

        if (
            this.element
        ) {

            return;
        }

        this.createCompass();

        this.createSpeedGauge();

        this.updateHeading(
            0
        );

        this.updateSpeed(
            0
        );
    }


    public static show():
        void {

        if (
            !this.element
        ) {

            return;
        }

        this.visible =
            true;

        this.element.hidden =
            false;
    }


    public static hide():
        void {

        if (
            !this.element
        ) {

            return;
        }

        this.visible =
            false;

        this.element.hidden =
            true;

        this.speedGauge
            ?.classList
            .remove(
                "speed-gauge--visible"
            );
    }


    public static update(
        state: CarrierState
    ): void {

        this.updateHeading(
            state.heading
        );

        this.updateSpeed(
            state.speedKmH
        );
    }


    private static createCompass():
        void {

        const element =
            document.createElement(
                "div"
            );

        element.id =
            "gameplayHud";

        element.hidden =
            true;


        const compass =
            document.createElement(
                "button"
            );

        compass.id =
            "headingCompass";

        compass.type =
            "button";

        compass.setAttribute(
            "aria-label",
            "Toggle compass labels"
        );

        compass.addEventListener(
            "click",
            this.onCompassClick
        );


        const viewport =
            document.createElement(
                "div"
            );

        viewport.className =
            "heading-compass__viewport";


        const tickLayer =
            document.createElement(
                "div"
            );

        tickLayer.className =
            "heading-compass__ticks";

        this.ticks =
            [];


        for (
            let index = 0;
            index < this.TickCount;
            index++
        ) {

            const tick =
                document.createElement(
                    "div"
                );

            tick.className =
                "heading-compass__tick";


            const line =
                document.createElement(
                    "span"
                );

            line.className =
                "heading-compass__tick-line";


            const label =
                document.createElement(
                    "span"
                );

            label.className =
                "heading-compass__tick-label";


            tick.appendChild(
                label
            );

            tick.appendChild(
                line
            );

            tickLayer.appendChild(
                tick
            );


            this.ticks.push({
                element:
                    tick,

                label
            });
        }


        const headingValue =
            document.createElement(
                "span"
            );

        headingValue.className =
            "heading-compass__heading";

        headingValue.textContent =
            "000.0°";


        viewport.appendChild(
            tickLayer
        );

        compass.appendChild(
            viewport
        );

        compass.appendChild(
            headingValue
        );

        element.appendChild(
            compass
        );

        document.body.appendChild(
            element
        );


        this.element =
            element;

        this.headingValue =
            headingValue;
    }


    private static createSpeedGauge():
        void {

        const gauge =
            document.createElement(
                "div"
            );

        gauge.id =
            "speedGauge";

        gauge.setAttribute(
            "role",
            "status"
        );

        gauge.setAttribute(
            "aria-label",
            "Carrier longitudinal speed: 0 kilometres per hour"
        );

        gauge.setAttribute(
            "aria-live",
            "off"
        );


        const viewport =
            document.createElement(
                "div"
            );

        viewport.className =
            "speed-gauge__viewport";


        for (
            let speed =
                this.MinimumSpeedKmH;
            speed <=
                this.MaximumDisplayedSpeedKmH;
            speed +=
                this.SpeedTickIntervalKmH
        ) {

            const positionPercent =
                this.speedToPercent(
                    speed
                );


            if (
                this.shouldLabelSpeed(
                    speed
                )
            ) {

                const label =
                    document.createElement(
                        "span"
                    );

                label.className =
                    "speed-gauge__label";


                if (
                    speed ===
                        this.ManoeuvringSpeedKmH
                ) {

                    label.classList.add(
                        "speed-gauge__label--manoeuvring"
                    );
                }


                label.style.bottom =
                    `${positionPercent}%`;

                label.textContent =
                    speed.toString();

                viewport.appendChild(
                    label
                );

                continue;
            }


            const tick =
                document.createElement(
                    "div"
                );

            tick.className =
                this.getSpeedTickClass(
                    speed
                );

            tick.style.bottom =
                `${positionPercent}%`;

            viewport.appendChild(
                tick
            );
        }


        const indicator =
            document.createElement(
                "div"
            );

        indicator.className =
            "speed-gauge__indicator";

        indicator.setAttribute(
            "aria-hidden",
            "true"
        );

        viewport.appendChild(
            indicator
        );


        const unit =
            document.createElement(
                "div"
            );

        unit.className =
            "speed-gauge__unit";

        unit.textContent =
            "km/h";


        gauge.appendChild(
            viewport
        );

        gauge.appendChild(
            unit
        );

        document.body.appendChild(
            gauge
        );


        this.speedGauge =
            gauge;

        this.speedIndicator =
            indicator;
    }


    private static updateHeading(
        heading: number
    ): void {

        const normalizedHeading =
            this.normalizeDegrees(
                heading
            );

        const displayedHeading =
            this.normalizeDegrees(
                Math.round(
                    normalizedHeading *
                    10
                ) /
                10
            );


        if (
            this.headingValue
        ) {

            this.headingValue.textContent =
                `${displayedHeading.toFixed(
                    1
                ).padStart(
                    5,
                    "0"
                )}°`;
        }


        const firstTickIndex =
            Math.floor(
                (
                    normalizedHeading -
                    this.CompassSpanDegrees /
                    2
                ) /
                this.MinorIntervalDegrees
            ) -
            1;


        for (
            let index = 0;
            index < this.ticks.length;
            index++
        ) {

            const tickIndex =
                firstTickIndex +
                index;

            const unwrappedAngle =
                tickIndex *
                this.MinorIntervalDegrees;

            const normalizedAngle =
                this.normalizeDegrees(
                    unwrappedAngle
                );

            const difference =
                unwrappedAngle -
                normalizedHeading;

            const positionPercent =
                50 +
                difference /
                this.CompassSpanDegrees *
                100;

            const tick =
                this.ticks[
                    index
                ];

            if (
                !tick
            ) {

                continue;
            }


            tick.element.style.left =
                `${positionPercent}%`;


            const intervalType =
                this.getIntervalType(
                    tickIndex
                );

            tick.element.className =
                `heading-compass__tick ` +
                `heading-compass__tick--${intervalType}`;

            tick.label.textContent =
                intervalType ===
                    "major"
                    ? this.getMajorLabel(
                        normalizedAngle
                    )
                    : "";
        }
    }


    private static updateSpeed(
        speedKmH: number
    ): void {

        const clampedSpeedKmH =
            Math.max(
                this.MinimumSpeedKmH,
                Math.min(
                    this.MaximumDisplayedSpeedKmH,
                    speedKmH
                )
            );

        const positionPercent =
            this.speedToPercent(
                clampedSpeedKmH
            );


        if (
            this.speedIndicator
        ) {

            this.speedIndicator.style.bottom =
                `${positionPercent}%`;
        }


        if (
            this.speedGauge
        ) {

            const roundedSpeedKmH =
                Math.round(
                    speedKmH
                );

            const movingLongitudinally =
                this.visible &&
                Math.abs(
                    speedKmH
                ) >
                this.SpeedVisibilityThresholdKmH;


            this.speedGauge.setAttribute(
                "aria-label",
                `Carrier longitudinal speed: ` +
                `${roundedSpeedKmH} kilometres per hour`
            );

            this.speedGauge.classList.toggle(
                "speed-gauge--visible",
                movingLongitudinally
            );
        }
    }


    private static speedToPercent(
        speedKmH: number
    ): number {

        return (
            (
                speedKmH -
                this.MinimumSpeedKmH
            ) /
            (
                this.MaximumDisplayedSpeedKmH -
                this.MinimumSpeedKmH
            )
        ) *
        100;
    }


    private static getSpeedTickClass(
        speedKmH: number
    ): string {

        const intervalClass =
            speedKmH %
                this.SpeedMediumIntervalKmH ===
                0
                ? "speed-gauge__tick--medium"
                : "speed-gauge__tick--minor";

        return [
            "speed-gauge__tick",
            intervalClass
        ].join(
            " "
        );
    }


    private static shouldLabelSpeed(
        speedKmH: number
    ): boolean {

        return (
            speedKmH ===
                this.MinimumSpeedKmH ||
            speedKmH ===
                0 ||
            speedKmH ===
                this.ManoeuvringSpeedKmH ||
            speedKmH ===
                this.MaximumDisplayedSpeedKmH ||
            speedKmH %
                this.SpeedLabelIntervalKmH ===
                0
        );
    }


    private static getIntervalType(
        tickIndex: number
    ):
        "major" |
        "medium" |
        "minor" {

        const normalizedTickIndex =
            this.positiveModulo(
                tickIndex,
                4
            );


        if (
            normalizedTickIndex ===
                0
        ) {

            return "major";
        }


        if (
            normalizedTickIndex ===
                2
        ) {

            return "medium";
        }


        return "minor";
    }


    private static getMajorLabel(
        angle: number
    ): string {

        if (
            this.labelMode ===
                "degrees"
        ) {

            return Math.round(
                angle
            )
                .toString()
                .padStart(
                    3,
                    "0"
                );
        }


        const directionIndex =
            Math.round(
                angle /
                this.MajorIntervalDegrees
            ) %
            this.DirectionLabels.length;


        return this.DirectionLabels[
            directionIndex
        ] ??
            "N";
    }


    private static readonly onCompassClick =
        (): void => {

            this.labelMode =
                this.labelMode ===
                    "direction"
                    ? "degrees"
                    : "direction";

            const headingText =
                this.headingValue
                    ?.textContent
                    ?.replace(
                        "°",
                        ""
                    ) ??
                "0";

            const heading =
                Number.parseFloat(
                    headingText
                );

            this.updateHeading(
                Number.isFinite(
                    heading
                )
                    ? heading
                    : 0
            );
        };


    private static normalizeDegrees(
        value: number
    ): number {

        return this.positiveModulo(
            value,
            360
        );
    }


    private static positiveModulo(
        value: number,
        divisor: number
    ): number {

        return (
            (
                value %
                divisor
            ) +
            divisor
        ) %
        divisor;
    }
}
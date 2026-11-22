import {
    Text
}
from "@archipeligo/shared";


import type {
    Region
}
from "@archipeligo/shared";


type MetricType =
    "temperature" |
    "moisture" |
    "volcanism" |
    "islandDensity";


export class RegionPanel {

    private static element:
        HTMLElement | null =
            null;

    private static title:
        HTMLHeadingElement | null =
            null;

    private static metrics:
        HTMLDivElement | null =
            null;

    private static expeditionButton:
        HTMLButtonElement | null =
            null;

    private static selectedRegion:
        Region | null =
            null;

    private static expeditionHandler:
        ((
            region: Region
        ) => void) |
        undefined;


    public static initialize():
        void {

        if (
            this.element
        ) {

            return;
        }


        const panel =
            document.createElement(
                "section"
            );

        panel.id =
            "regionPanel";

        panel.hidden =
            true;

        panel.setAttribute(
            "aria-labelledby",
            "regionPanelTitle"
        );


        const header =
            document.createElement(
                "header"
            );

        header.className =
            "region-panel__header";


        const title =
            document.createElement(
                "h2"
            );

        title.id =
            "regionPanelTitle";

        title.className =
            "region-panel__title";

        title.textContent =
            Text.get(
                Text.region.title
            );


        const closeButton =
            document.createElement(
                "button"
            );

        closeButton.type =
            "button";

        closeButton.className =
            "region-panel__close iconButton";

        closeButton.textContent =
            "✕";

        closeButton.setAttribute(
            "aria-label",
            "Close region information"
        );

        closeButton.addEventListener(
            "click",
            () => {

                this.hide();
            }
        );


        header.appendChild(
            title
        );

        header.appendChild(
            closeButton
        );


        const metrics =
            document.createElement(
                "div"
            );

        metrics.className =
            "region-panel__metrics";


        const footer =
            document.createElement(
                "footer"
            );

        footer.className =
            "region-panel__footer";


        const expeditionButton =
            document.createElement(
                "button"
            );

        expeditionButton.id =
            "expeditionButton";

        expeditionButton.type =
            "button";

        expeditionButton.className =
            "region-panel__expedition-button";

        expeditionButton.textContent =
            Text.get(
                Text.expedition.start
            );

        expeditionButton.disabled =
            true;

        expeditionButton.addEventListener(
            "click",
            () => {

                if (
                    !this.selectedRegion ||
                    !this.expeditionHandler
                ) {

                    return;
                }

                this.expeditionHandler(
                    this.selectedRegion
                );
            }
        );


        footer.appendChild(
            expeditionButton
        );


        panel.appendChild(
            header
        );

        panel.appendChild(
            metrics
        );

        panel.appendChild(
            footer
        );


        document.body.appendChild(
            panel
        );


        this.element =
            panel;

        this.title =
            title;

        this.metrics =
            metrics;

        this.expeditionButton =
            expeditionButton;
    }


    public static onStartExpedition(
        handler:
            (
                region: Region
            ) => void
    ): void {

        this.expeditionHandler =
            handler;

        this.showStartExpeditionButton();
    }


    public static showStartExpeditionButton():
        void {

        if (
            !this.expeditionButton
        ) {

            return;
        }

        this.expeditionButton.textContent =
            Text.get(
                Text.expedition.start
            );
    }


    public static setExpeditionButtonEnabled(
        enabled: boolean
    ): void {

        if (
            !this.expeditionButton
        ) {

            return;
        }

        this.expeditionButton.disabled =
            !enabled;
    }


    public static show(
        region: Region,
        areaKm2: number
    ): void {

        if (
            !this.element ||
            !this.title ||
            !this.metrics ||
            !this.expeditionButton
        ) {

            throw new Error(
                "RegionPanel has not been initialized."
            );
        }


        this.selectedRegion =
            region;


        /*
         * Generated region names are proper names
         * and are not localised.
         */

        this.title.textContent =
            region.name;


        this.metrics.replaceChildren();


        this.addAreaRow(
            Text.get(
                Text.region.area
            ),
            `${Math.round(
                areaKm2
            ).toLocaleString()} km²`
        );


        this.addMetricRow(
            Text.get(
                Text.region.temperature
            ),
            region.climate.temperature,
            "temperature"
        );


        this.addMetricRow(
            Text.get(
                Text.region.moisture
            ),
            region.climate.moisture,
            "moisture"
        );


        this.addMetricRow(
            Text.get(
                Text.region.volcanism
            ),
            region.geology.volcanism,
            "volcanism"
        );


        this.addMetricRow(
            Text.get(
                Text.region.islandDensity
            ),
            region.geology.islandDensity,
            "islandDensity"
        );


        this.expeditionButton.hidden =
            false;

        this.expeditionButton.disabled =
            false;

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

        this.element.hidden =
            true;
    }


    public static dispose():
        void {

        this.expeditionHandler =
            undefined;

        this.selectedRegion =
            null;


        if (
            this.element
        ) {

            this.element.remove();
        }


        this.element =
            null;

        this.title =
            null;

        this.metrics =
            null;

        this.expeditionButton =
            null;
    }


    private static addAreaRow(
        labelText: string,
        valueText: string
    ): void {

        if (
            !this.metrics
        ) {

            return;
        }


        const row =
            document.createElement(
                "div"
            );

        row.className =
            "region-panel__metric";


        const label =
            document.createElement(
                "span"
            );

        label.className =
            "region-panel__metric-label";

        label.textContent =
            labelText;


        const value =
            document.createElement(
                "span"
            );

        value.className =
            "region-panel__metric-value";

        value.textContent =
            valueText;


        row.appendChild(
            label
        );

        row.appendChild(
            value
        );


        this.metrics.appendChild(
            row
        );
    }


    private static addMetricRow(
        labelText: string,
        value: number,
        type: MetricType
    ): void {

        if (
            !this.metrics
        ) {

            return;
        }


        const normalizedValue =
            Math.max(
                0,
                Math.min(
                    1,
                    value
                )
            );


        const row =
            document.createElement(
                "div"
            );

        row.className =
            "region-panel__metric";


        const label =
            document.createElement(
                "span"
            );

        label.className =
            "region-panel__metric-label";

        label.textContent =
            labelText;


        const gaugeContainer =
            document.createElement(
                "div"
            );

        gaugeContainer.className =
            "region-panel__gauge-container";


        const gauge =
            document.createElement(
                "div"
            );

        gauge.className =
            "region-panel__gauge";


        const fill =
            document.createElement(
                "div"
            );

        fill.className =
            `region-panel__gauge-fill ` +
            `region-panel__gauge-fill--${type}`;

        fill.style.width =
            `${Math.round(
                normalizedValue *
                100
            )}%`;


        gauge.appendChild(
            fill
        );


        const valueLabel =
            document.createElement(
                "span"
            );

        valueLabel.className =
            "region-panel__gauge-value";

        valueLabel.textContent =
            `${Math.round(
                value *
                100
            )}%`;


        gaugeContainer.appendChild(
            gauge
        );

        gaugeContainer.appendChild(
            valueLabel
        );


        row.appendChild(
            label
        );

        row.appendChild(
            gaugeContainer
        );


        this.metrics.appendChild(
            row
        );
    }
}
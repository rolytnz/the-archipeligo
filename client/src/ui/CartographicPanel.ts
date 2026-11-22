import {
    Text
}
from "@archipeligo/shared";


export class CartographicPanel {

    private static element:
        HTMLElement | null =
            null;

    private static title:
        HTMLHeadingElement | null =
            null;

    private static metrics:
        HTMLDivElement | null =
            null;

    private static continueButton:
        HTMLButtonElement | null =
            null;

    private static continueExpeditionHandler:
        (() => void) |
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
            "cartographicPanel";

        panel.hidden =
            true;

        panel.setAttribute(
            "aria-labelledby",
            "cartographicPanelTitle"
        );


        const header =
            document.createElement(
                "header"
            );

        header.className =
            "cartographic-panel__header";


        const title =
            document.createElement(
                "h2"
            );

        title.id =
            "cartographicPanelTitle";

        title.className =
            "cartographic-panel__title";

        title.textContent =
            Text.get(
                Text.cartography.title
            );


        const closeButton =
            document.createElement(
                "button"
            );

        closeButton.type =
            "button";

        closeButton.className =
            "cartographic-panel__close iconButton";

        closeButton.textContent =
            "✕";

        closeButton.setAttribute(
            "aria-label",
            "Close cartographic information"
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
            "cartographic-panel__metrics";


        const footer =
            document.createElement(
                "footer"
            );

        footer.className =
            "cartographic-panel__footer";


        const continueButton =
            document.createElement(
                "button"
            );

        continueButton.id =
            "continueExpeditionButton";

        continueButton.type =
            "button";

        continueButton.className =
            "cartographic-panel__continue-button";

        continueButton.textContent =
            Text.get(
                Text.expedition.continue
            );

        continueButton.disabled =
            true;

        continueButton.addEventListener(
            "click",
            () => {

                if (
                    !this.continueExpeditionHandler
                ) {

                    return;
                }

                this.continueExpeditionHandler();
            }
        );


        footer.appendChild(
            continueButton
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

        this.continueButton =
            continueButton;
    }


    public static onContinueExpedition(
        handler: () => void
    ): void {

        this.continueExpeditionHandler =
            handler;
    }


    public static clearContinueExpeditionHandler():
        void {

        this.continueExpeditionHandler =
            undefined;
    }


    public static show(
        currentRegion: string,
        currentLocation: string,
        ownedIslands: number,
        discoveredIslands: number
    ): void {

        if (
            !this.element ||
            !this.metrics ||
            !this.continueButton
        ) {

            throw new Error(
                "CartographicPanel has not been initialized."
            );
        }


        this.metrics.replaceChildren();


        this.addMetricRow(
            Text.get(
                Text.region.current
            ),
            currentRegion
        );


        this.addMetricRow(
            Text.get(
                Text.region.location
            ),
            currentLocation
        );


        this.addMetricRow(
            Text.get(
                Text.cartography.islands
            ),
            `${ownedIslands} / ${discoveredIslands}`
        );


        this.continueButton.hidden =
            false;

        this.continueButton.disabled =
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

        this.continueExpeditionHandler =
            undefined;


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

        this.continueButton =
            null;
    }


    private static addMetricRow(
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
            "cartographic-panel__metric";


        const label =
            document.createElement(
                "span"
            );

        label.className =
            "cartographic-panel__metric-label";

        label.textContent =
            labelText;


        const value =
            document.createElement(
                "span"
            );

        value.className =
            "cartographic-panel__metric-value";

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
}
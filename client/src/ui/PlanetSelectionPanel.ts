import {
    Text
}
from "@archipeligo/shared";

import type {
    Planet
}
from "@archipeligo/shared";

import {
    ProgressWidget
}
from "./ProgressWidget.js";


interface RenderModeOption {

    value:
        string;

    label:
        string;
}


export class PlanetSelectionPanel {

    private static container:
        HTMLDivElement;

    private static planetSelect:
        HTMLSelectElement;

    private static loadPlanetButton:
        HTMLButtonElement;

    private static generatePlanetButton:
        HTMLButtonElement;

    private static renderModeSelect:
        HTMLSelectElement;

    private static status:
        HTMLDivElement;

    private static progressWidget:
        ProgressWidget;

    private static loadPlanetHandler:
        (() => void) |
        undefined;

    private static generatePlanetHandler:
        (() => void) |
        undefined;

    private static renderModeChangedHandler:
        (() => void) |
        undefined;

    private static createOption(
        value: string,
        label: string
    ): HTMLOptionElement {

        const option =
            document.createElement(
                "option"
            );

        option.value =
            value;

        option.textContent =
            label;

        return option;
    }

    public static initialize():
        void {

        this.container =
            this.getElement(
                "controls",
                HTMLDivElement
            );

        this.planetSelect =
            this.getElement(
                "planetSelect",
                HTMLSelectElement
            );

        this.loadPlanetButton =
            this.getElement(
                "loadPlanetButton",
                HTMLButtonElement
            );

        this.generatePlanetButton =
            this.getElement(
                "generatePlanetButton",
                HTMLButtonElement
            );

        this.renderModeSelect =
            this.getElement(
                "renderMode",
                HTMLSelectElement
            );

        this.status =
            this.getElement(
                "status",
                HTMLDivElement
            );

        const progressContainer =
            this.getElement(
                "planetGenerationProgress",
                HTMLDivElement
            );

        this.progressWidget =
            new ProgressWidget(
                progressContainer
            );

        this.loadPlanetButton.textContent =
            Text.get(
                Text.planet.load
            );

        this.generatePlanetButton.textContent =
            Text.get(
                Text.planet.generate
            );

        this.planetSelect.setAttribute(
            "aria-label",
            Text.get(
                Text.planet.selectPlaceholder
            )
        );

        this.renderModeSelect.setAttribute(
            "aria-label",
            Text.get(
                Text.planet.renderModePlaceholder
            )
        );

        this.loadPlanetButton
            .addEventListener(
                "click",
                () => {

                    this.loadPlanetHandler?.();
                }
            );

        this.generatePlanetButton
            .addEventListener(
                "click",
                () => {

                    this.generatePlanetHandler?.();
                }
            );

        this.renderModeSelect
            .addEventListener(
                "change",
                () => {

                    this.renderModeChangedHandler?.();
                }
            );

        this.clearStatus();
    }


    private static getElement<
        T extends HTMLElement
    >(
        id: string,
        elementType: {
            new(): T;
        }
    ): T {

        const element =
            document.getElementById(
                id
            );

        if (
            !(
                element instanceof
                elementType
            )
        ) {

            throw new Error(
                `Element '${id}' was not found or has the wrong type.`
            );
        }

        return element;
    }


    public static onLoadPlanet(
        handler: () => void
    ): void {

        this.loadPlanetHandler =
            handler;
    }


    public static onGeneratePlanet(
        handler: () => void
    ): void {

        this.generatePlanetHandler =
            handler;
    }


    public static onRenderModeChanged(
        handler: () => void
    ): void {

        this.renderModeChangedHandler =
            handler;
    }


    public static getSelectedPlanetId():
        string {

        return this.planetSelect.value;
    }


    public static getSelectedRenderMode():
        string {

        return this.renderModeSelect.value;
    }


    public static getProgressWidget():
        ProgressWidget {

        return this.progressWidget;
    }


    public static setPlanets(
        planets: readonly Planet[]
    ): void {

        this.planetSelect.replaceChildren();

        this.planetSelect.appendChild(
            this.createOption(
                "",
                Text.get(
                    Text.planet.selectPlaceholder
                )
            )
        );

        for (
            const planet
            of planets
        ) {

            this.planetSelect.appendChild(
                this.createOption(
                    planet.id,
                    `${planet.id.substring(
                        0,
                        8
                    )} | ` +
                    `${planet.regionCount} ` +
                    Text.get(
                        Text.planet.regions
                    )
                )
            );
        }
    }

    
    public static setRenderModes(
        modes:
            readonly RenderModeOption[]
    ): void {

        this.renderModeSelect.replaceChildren();

        for (
            const mode
            of modes
        ) {

            this.renderModeSelect.appendChild(
                this.createOption(
                    mode.value,
                    mode.label
                )
            );
        }
    }


    public static showMessage(
        message: string
    ): void {

        this.status.textContent =
            message;
    }


    public static showError(
        message: string
    ): void {

        this.status.textContent =
            message;
    }


    public static clearStatus():
        void {

        this.status.textContent =
            "";
    }


    public static hide():
        void {

        this.container.hidden =
            true;
    }


    public static show():
        void {

        this.container.hidden =
            false;
    }


    public static dispose():
        void {

        this.loadPlanetHandler =
            undefined;

        this.generatePlanetHandler =
            undefined;

        this.renderModeChangedHandler =
            undefined;

        this.clearStatus();
    }
}
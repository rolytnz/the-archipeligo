import * as BABYLON
from "@babylonjs/core";

import * as GUI
from "@babylonjs/gui";

import type {
    Region
}
from "@archipeligo/shared";

import {
    Colors,
    Theme
}
from "@/styles/index.js";

import {
    Factory,
    ViewportService
}
from "@/ui/index.js";

export class RegionInfoPanel {

    private static texture:
        GUI.AdvancedDynamicTexture;

    private static panel:
        GUI.Rectangle;

    private static title:
        GUI.TextBlock;

    private static contentGrid:
        GUI.Grid;

    private static startExpeditionButton:
        GUI.Button;

    private static selectedRegion:
        Region | null =
        null;

    private static startExpeditionHandler:
        ((
            region: Region
        ) => void) |
        undefined;

    private static addMetricRow(
        row: number,
        label: string,
        value: number,
        color: string
    ): void {

        const metricLabel =
            Factory.metricLabel(
                label,
                ViewportService
                    .panel
                    .bodyFontSize
            );

        const gauge =
            Factory.gauge(
                value,
                color
            );

        this.contentGrid.addControl(
            metricLabel,
            row,
            0
        );

        this.contentGrid.addControl(
            gauge,
            row,
            1
        );
    }

    public static initialize(
        scene: BABYLON.Scene
    ): void {

        const layout =
            ViewportService.panel;

        this.texture =
            GUI.AdvancedDynamicTexture
                .CreateFullscreenUI(
                    "ui",
                    true,
                    scene
                );

        this.panel =
            Factory.panel(
                "regionPanel"
            );

        this.panel.width =
            layout.width;

        this.panel.height =
            layout.height;

        this.panel.paddingTop =
            layout.paddingTop;

        this.panel.paddingRight =
            layout.paddingRight;

        this.panel.horizontalAlignment =
            ViewportService.isMobile
                ? GUI.Control.HORIZONTAL_ALIGNMENT_CENTER
                : GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT;

        this.panel.verticalAlignment =
            ViewportService.isMobile
                ? GUI.Control.VERTICAL_ALIGNMENT_BOTTOM
                : GUI.Control.VERTICAL_ALIGNMENT_TOP;

        this.panel.isVisible =
            false;

        this.texture.addControl(
            this.panel
        );

        const grid =
            new GUI.Grid();

        grid.width =
            1;

        grid.height =
            1;

        grid.addRowDefinition(
            Theme.panelHeaderHeight,
            true
        );

        grid.addRowDefinition(
            1
        );

        grid.addRowDefinition(
            Theme.panelFooterHeight,
            true
        );

        this.panel.addControl(
            grid
        );

        //
        // Header
        //

        const header =
            new GUI.Rectangle();

        header.background =
            Colors.accentBackground;

        header.thickness =
            0;

        grid.addControl(
            header,
            0,
            0
        );

        this.title =
            new GUI.TextBlock();

        this.title.text =
            "Region";

        this.title.color =
            Colors.accentText;

        this.title.fontSize =
            layout.titleFontSize;

        this.title.textHorizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;

        this.title.paddingLeft =
            Theme.spacingMd;

        header.addControl(
            this.title
        );

        header.addControl(
            Factory.closeButton(
                () => {

                    this.hide();
                }
            )
        );

        //
        // Content Area
        //

        const contentContainer =
            new GUI.Rectangle();

        contentContainer.thickness =
            0;

        grid.addControl(
            contentContainer,
            1,
            0
        );

        this.contentGrid =
            Factory.metricGrid(
                5
            );

        contentContainer.addControl(
            this.contentGrid
        );

        //
        // Start Expedition Button
        //

        this.startExpeditionButton =
            Factory.primaryButton(
                "startExpedition",
                "Start Expedition"
            );

        this.startExpeditionButton.width =
            layout.buttonWidth;

        this.startExpeditionButton.height =
            layout.buttonHeight;

        this.startExpeditionButton.isEnabled =
            false;

        this.startExpeditionButton.horizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_CENTER;

        this.startExpeditionButton.verticalAlignment =
            GUI.Control.VERTICAL_ALIGNMENT_CENTER;

        this.startExpeditionButton
            .onPointerClickObservable
            .add(
                () => {

                    if (
                        !this.selectedRegion ||
                        !this.startExpeditionHandler
                    ) {

                        return;
                    }

                    this.startExpeditionHandler(
                        this.selectedRegion
                    );
                }
            );

        grid.addControl(
            this.startExpeditionButton,
            2,
            0
        );
    }

    public static onStartExpedition(
        handler:
            (
                region: Region
            ) => void
    ): void {

        this.startExpeditionHandler =
            handler;
    }

    public static clearStartExpeditionHandler():
        void {

        this.startExpeditionHandler =
            undefined;
    }

    public static hide():
        void {

        this.panel.isVisible =
            false;
    }

    public static show(
        region: Region,
        areaKm2: number
    ): void {

console.log(
    Colors.temperature
);

console.log(
    Colors.moisture
);

console.log(
    Colors.volcanism
);

console.log(
    Colors.islandDensity
);

        this.selectedRegion =
            region;

        this.title.text =
            region.name;

        this.contentGrid.clearControls();

        const areaLabel =
            Factory.metricLabel(
                "Area",
                ViewportService
                    .panel
                    .bodyFontSize
            );

        const areaValue =
            Factory.metricValue(
                `${Math.round(
                    areaKm2
                ).toLocaleString()} km²`,
                ViewportService
                    .panel
                    .bodyFontSize
            );

        this.contentGrid.addControl(
            areaLabel,
            0,
            0
        );

        this.contentGrid.addControl(
            areaValue,
            0,
            1
        );

        this.addMetricRow(
            1,
            "Temperature",
            region.climate.temperature,
            Colors.temperature
        );

        this.addMetricRow(
            2,
            "Moisture",
            region.climate.moisture,
            Colors.moisture
        );

        this.addMetricRow(
            3,
            "Volcanism",
            region.geology.volcanism,
            Colors.volcanism
        );

        this.addMetricRow(
            4,
            "Island Density",
            region.geology.islandDensity,
            Colors.islandDensity
        );

        this.startExpeditionButton.isEnabled =
            true;

        this.panel.isVisible =
            true;
    }

    public static dispose():
        void {

        this.startExpeditionHandler =
            undefined;

        this.selectedRegion =
            null;

        if (
            this.panel
        ) {

            this.panel.isVisible =
                false;
        }
    }
}
import * as BABYLON
from "@babylonjs/core";

import * as GUI
from "@babylonjs/gui";

import {
    Text
}
from "@archipeligo/shared";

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

    private static expeditionButton:
        GUI.Button;

    private static selectedRegion:
        Region | null =
        null;

    private static expeditionHandler:
        ((
            region: Region
        ) => void) |
        undefined;


    public static showStartExpeditionButton():
        void {

        Factory.setButtonText(
            this.expeditionButton,
            Text.get(
                Text.expedition.start
            )
        );
    }

    public static setExpeditionButtonEnabled(
        enabled: boolean
    ): void {

        this.expeditionButton.isEnabled =
            enabled;
    }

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
            Text.get(
                Text.region.title
            );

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

        this.expeditionButton =
            Factory.primaryButton(
                "expeditionButton",
                Text.get(
                    Text.expedition.start
                )
            );

        Factory.configurePanelActionButton(
            this.expeditionButton,
            layout.buttonWidth,
            layout.buttonHeight
        );

        this.expeditionButton
            .onPointerClickObservable
            .add(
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

        grid.addControl(
            this.expeditionButton,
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

        this.expeditionHandler =
            handler;

        this.showStartExpeditionButton();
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

        this.selectedRegion =
            region;

        //
        // Generated region names are proper names
        // and are not localised.
        //

        this.title.text =
            region.name;

        this.contentGrid.clearControls();

        const areaLabel =
            Factory.metricLabel(
                Text.get(
                    Text.region.area
                ),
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
            Text.get(
                Text.region.temperature
            ),
            region.climate.temperature,
            Colors.temperature
        );

        this.addMetricRow(
            2,
            Text.get(
                Text.region.moisture
            ),
            region.climate.moisture,
            Colors.moisture
        );

        this.addMetricRow(
            3,
            Text.get(
                Text.region.volcanism
            ),
            region.geology.volcanism,
            Colors.volcanism
        );

        this.addMetricRow(
            4,
            Text.get(
                Text.region.islandDensity
            ),
            region.geology.islandDensity,
            Colors.islandDensity
        );

        this.expeditionButton.isVisible =
            true;

        this.expeditionButton.isEnabled =
            true;

        this.panel.isVisible =
            true;
    }


    public static dispose():
        void {

        this.expeditionHandler =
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
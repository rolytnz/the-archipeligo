import * as BABYLON
from "@babylonjs/core";

import * as GUI
from "@babylonjs/gui";

import {
    Text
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


export class CartographicInfoPanel {

    private static texture:
        GUI.AdvancedDynamicTexture;

    private static panel:
        GUI.Rectangle;

    private static title:
        GUI.TextBlock;

    private static contentGrid:
        GUI.Grid;

    private static continueButton:
        GUI.Button;

    private static continueExpeditionHandler:
        (() => void) |
        undefined;


    public static initialize(
        scene: BABYLON.Scene
    ): void {

        const layout =
            ViewportService.panel;

        this.texture =
            GUI.AdvancedDynamicTexture
                .CreateFullscreenUI(
                    "cartographyUi",
                    true,
                    scene
                );

        this.panel =
            Factory.panel(
                "cartographicPanel"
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
                Text.cartography.title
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
        // Content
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
                3
            );

        contentContainer.addControl(
            this.contentGrid
        );


        //
        // Continue Button
        //

        this.continueButton =
            Factory.primaryButton(
                "continueExpeditionButton",
                Text.get(
                    Text.expedition.continue
                )
            );

        Factory.configurePanelActionButton(
            this.continueButton,
            layout.buttonWidth,
            layout.buttonHeight
        );

        this.continueButton
            .onPointerClickObservable
            .add(
                () => {

                    if (
                        !this
                            .continueExpeditionHandler
                    ) {

                        return;
                    }

                    this
                        .continueExpeditionHandler();
                }
            );

        grid.addControl(
            this.continueButton,
            2,
            0
        );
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

        this.contentGrid
            .clearControls();

        const bodyFontSize =
            ViewportService
                .panel
                .bodyFontSize;

        const currentRegionLabel =
            Factory.metricLabel(
                Text.get(
                    Text.region.current
                ),
                bodyFontSize
            );

        const currentRegionValue =
            Factory.metricValue(
                currentRegion,
                bodyFontSize
            );

        this.contentGrid.addControl(
            currentRegionLabel,
            0,
            0
        );

        this.contentGrid.addControl(
            currentRegionValue,
            0,
            1
        );

        const currentLocationLabel =
            Factory.metricLabel(
                Text.get(
                    Text.region.location
                ),
                bodyFontSize
            );

        const currentLocationValue =
            Factory.metricValue(
                currentLocation,
                bodyFontSize
            );

        this.contentGrid.addControl(
            currentLocationLabel,
            1,
            0
        );

        this.contentGrid.addControl(
            currentLocationValue,
            1,
            1
        );

        const islandsLabel =
            Factory.metricLabel(
                Text.get(
                    Text.cartography.islands
                ),
                bodyFontSize
            );

        const islandsValue =
            Factory.metricValue(
                `${ownedIslands} / ${discoveredIslands}`,
                bodyFontSize
            );

        this.contentGrid.addControl(
            islandsLabel,
            2,
            0
        );

        this.contentGrid.addControl(
            islandsValue,
            2,
            1
        );

        this.continueButton.isVisible =
            true;

        this.continueButton.isEnabled =
            true;

        this.panel.isVisible =
            true;
    }


    public static hide():
        void {

        if (
            !this.panel
        ) {

            return;
        }

        this.panel.isVisible =
            false;
    }


    public static dispose():
        void {

        this.continueExpeditionHandler =
            undefined;

        if (
            this.panel
        ) {

            this.panel.isVisible =
                false;
        }
    }
}
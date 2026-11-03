import * as BABYLON
from "@babylonjs/core";

export interface PanelLayout {

    width: string;

    height: string;

    paddingTop: string;

    paddingRight: string;

    titleFontSize: number;

    bodyFontSize: number;

    buttonWidth: string;

    buttonHeight: string;
}

export class ViewportService {

    private static scene:
        BABYLON.Scene;

    public static initialize(
        scene: BABYLON.Scene
    ): void {

        this.scene =
            scene;
    }

    public static get width():
        number {

        if (
            !this.scene
        ) {

            throw new Error(
                "ViewportService has not been initialized."
            );
        }

        return this.scene
            .getEngine()
            .getRenderWidth();
    }

    public static get height():
        number {

        return this.scene
            .getEngine()
            .getRenderHeight();
    }

    public static get isMobile():
        boolean {

        return (
            this.width < 768 ||
            this.height < 600
        );
    }

    public static get isTablet():
        boolean {

        return (
            !this.isMobile &&
            this.width < 1200
        );
    }

    public static get isDesktop():
        boolean {

        return (
            !this.isMobile &&
            !this.isTablet
        );
    }

    public static get panel():
        PanelLayout {

        if (
            this.isMobile
        ) {

            return {

                width:
                    "90%",

                height:
                    "420px",

                paddingTop:
                    "10px",

                paddingRight:
                    "0px",

                titleFontSize:
                    22,

                bodyFontSize:
                    14,

                buttonWidth:
                    "220px",

                buttonHeight:
                    "50px"
            };
        }

        if (
            this.isTablet
        ) {

            return {

                width:
                    "360px",

                height:
                    "340px",

                paddingTop:
                    "20px",

                paddingRight:
                    "20px",

                titleFontSize:
                    18,

                bodyFontSize:
                    11,

                buttonWidth:
                    "200px",

                buttonHeight:
                    "40px"
            };
        }

        return {

            width:
                "320px",

            height:
                "340px",

            paddingTop:
                "20px",

            paddingRight:
                "20px",

            titleFontSize:
                18,

            bodyFontSize:
                10,

            buttonWidth:
                "180px",

            buttonHeight:
                "40px"
        };
    }
}
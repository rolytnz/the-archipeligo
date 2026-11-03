import {
    Theme
}
from "@/styles/index.js";

export class Colors {

    //
    // UI
    //

    public static get background():
        string {

        return Theme.getColorVariable(
            "--bg-color"
        );
    }

    public static get text():
        string {

        return Theme.getColorVariable(
            "--text-color"
        );
    }

    public static get textSoft():
        string {

        return Theme.getColorVariable(
            "--text-soft-color"
        );
    }

    public static get textStrong():
        string {

        return Theme.getColorVariable(
            "--text-strong-color"
        );
    }

    public static get subtle():
        string {

        return Theme.getColorVariable(
            "--subtle-color"
        );
    }

    public static get border():
        string {

        return Theme.getColorVariable(
            "--border-color"
        );
    }

    public static get shadow():
        string {

        return Theme.getColorVariable(
            "--shadow-color"
        );
    }

    public static get input():
        string {

        return Theme.getColorVariable(
            "--input-color"
        );
    }

    public static get outline():
        string {

        return Theme.getColorVariable(
            "--outline-color"
        );
    }

    public static get mark():
        string {

        return Theme.getColorVariable(
            "--mark-color"
        );
    }

    public static get accent():
        string {

        return Theme.getColorVariable(
            "--accent-color"
        );
    }

    public static get accentBackground():
        string {

        return Theme.getColorVariable(
            "--accent-bg-color"
        );
    }

    public static get accentText():
        string {

        return Theme.getColorVariable(
            "--accent-text-color"
        );
    }

    public static get accentShadow():
        string {

        return Theme.getColorVariable(
            "--accent-shadow-color"
        );
    }

    public static get accentMark():
        string {

        return Theme.getColorVariable(
            "--accent-mark-color"
        );
    }

    public static get light():
        string {

        return Theme.getColorVariable(
            "--light-color"
        );
    }

    public static get dark():
        string {

        return Theme.getColorVariable(
            "--dark-color"
        );
    }

    //
    // Cartography
    //

    public static get currentLocation():
        string {

        return Theme.getColorVariable(
            "--current-location-color"
        );
    }

    public static get discoveredIsland():
        string {

        return Theme.getColorVariable(
            "--discovered-island-color"
        );
    }

    public static get ownedIsland():
        string {

        return Theme.getColorVariable(
            "--owned-island-color"
        );
    }

    //
    // Core Colours
    //

    public static get temperature():
        string {

        return Theme.getColorVariable(
            "--temperature-color"
        );
    }

    public static get moisture():
        string {

        return Theme.getColorVariable(
            "--moisture-color"
        );
    }

    public static get volcanism():
        string {

        return Theme.getColorVariable(
            "--volcanism-color"
        );
    }

    public static get islandDensity():
        string {

        return Theme.getColorVariable(
            "--island-density-color"
        );
    }

    //
    // Gameplay
    //

    public static get habitability():
        string {

        return Theme.getColorVariable(
            "--habitability-color"
        );
    }

    public static get resource():
        string {

        return Theme.getColorVariable(
            "--resource-color"
        );
    }

    public static get danger():
        string {

        return Theme.getColorVariable(
            "--danger-color"
        );
    }

    //
    // UI Specific
    //

    public static get gaugeBackground():
        string {

        return Theme.getColorVariable(
            "--gauge-background-color"
        );
    }
}
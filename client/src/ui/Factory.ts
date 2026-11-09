//modules
import * as GUI
from "@babylonjs/gui";

//local
import {
    Colors,
    Theme
}
from "@/styles/index.js";

export class Factory {

    public static readonly expeditionButtonId =
        "expeditionButton";

    public static panel(
        name: string
    ): GUI.Rectangle {

        const panel =
            new GUI.Rectangle(
                name
            );

        panel.cornerRadius =
            Theme.panelRadius;

        panel.thickness =
            Theme.borderWidth;

        panel.color =
            Colors.border;

        panel.background =
            Colors.subtle;

        return panel;
    }

    public static primaryButton(
        name: string,
        text: string
    ): GUI.Button {

        const button =
            GUI.Button
                .CreateSimpleButton(
                    name,
                    text
                );

        button.cornerRadius =
            Theme.buttonRadius;

        button.color =
            Colors.accentText;

        button.background =
            Colors.accent;

        button.thickness =
            0;

        return button;
    }

    public static setButtonText(
        button: GUI.Button,
        text: string
    ): void {

        const child =
            button.children[0];

        if (
            !(child instanceof GUI.TextBlock)
        ) {

            throw new Error(
                "Button does not contain a TextBlock."
            );
        }

        child.text =
            text;
    }

    public static gauge(
        value: number,
        color: string
    ): GUI.Grid {

        const gauge =
            new GUI.Grid();

        gauge.height =
            "24px";

        gauge.addColumnDefinition(
            1
        );

        gauge.addColumnDefinition(
            60,
            true
        );

        const background =
            new GUI.Rectangle();

        background.thickness =
            Theme.borderWidth;

        background.color =
            Colors.border;

        background.background =
            Colors.gaugeBackground;

        background.cornerRadius =
            Theme.buttonRadius;

        gauge.addControl(
            background,
            0,
            0
        );

        const fill =
            new GUI.Rectangle();

        fill.thickness =
            0;

        fill.horizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;

        fill.background =
            color;

        fill.cornerRadius =
            Theme.buttonRadius;

        fill.width =
            `${Math.round(
                Math.max(
                    0,
                    Math.min(
                        1,
                        value
                    )
                ) * 100
            )}%`;

        background.addControl(
            fill
        );

        const label =
            new GUI.TextBlock();

        label.text =
            `${Math.round(
                value * 100
            )}%`;

        label.color =
            Colors.text;

        gauge.addControl(
            label,
            0,
            1
        );

        return gauge;
    }

    public static metricGrid(
        rows: number
    ): GUI.Grid {

        const grid =
            this.createMetricGrid();

        for (
            let row = 0;
            row < rows;
            row++
        ) {

            grid.addRowDefinition(
                Theme.metricRowHeight,
                true
            );
        }

        return grid;
    }

    private static createMetricGrid():
        GUI.Grid {

        const grid =
            new GUI.Grid();

        grid.paddingLeft =
            Theme.spacingMd;

        grid.paddingRight =
            Theme.spacingMd;

        grid.paddingTop =
            Theme.spacingMd;

        grid.addColumnDefinition(
            0.45
        );

        grid.addColumnDefinition(
            0.55
        );

        return grid;
    }

    public static metricLabel(
        text: string,
        fontSize: number
    ): GUI.TextBlock {

        const label =
            new GUI.TextBlock();

        label.text =
            text;

        label.color =
            Colors.text;

        label.fontSize =
            fontSize;

        label.textHorizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;

        return label;
    }

    public static metricValue(
        text: string,
        fontSize: number
    ): GUI.TextBlock {

        const value =
            new GUI.TextBlock();

        value.text =
            text;

        value.color =
            Colors.text;

        value.fontSize =
            fontSize;

        value.textHorizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT;

        return value;
    }

    public static closeButton(
        onClick: () => void
    ): GUI.Button {

        const button =
            GUI.Button
                .CreateSimpleButton(
                    "closeButton",
                    "✕"
                );

        button.width =
            Theme.squareButtonSize;

        button.height =
            Theme.squareButtonSize;

        button.color =
            Colors.accentText;

        button.background =
            Colors.danger;

        button.cornerRadius =
            Theme.buttonRadius;

        button.horizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_RIGHT;

        button.verticalAlignment =
            GUI.Control.VERTICAL_ALIGNMENT_CENTER;

        button.left =
            Theme.negativeSpacingSm;

        button
            .onPointerClickObservable
            .add(
                onClick
            );

        return button;
    }

    public static configurePanelActionButton(
        button: GUI.Button,
        width: string,
        height: string
    ): void {

        button.width =
            width;

        button.height =
            height;

        button.isVisible =
            false;

        button.isEnabled =
            false;

        button.horizontalAlignment =
            GUI.Control.HORIZONTAL_ALIGNMENT_CENTER;

        button.verticalAlignment =
            GUI.Control.VERTICAL_ALIGNMENT_CENTER;
    }

    public static clearDropdown(
        dropdown: HTMLSelectElement
    ): void {

        dropdown.replaceChildren();
    }

    public static createOption(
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

}
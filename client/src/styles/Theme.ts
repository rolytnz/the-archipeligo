import {
    Color3,
    Color4
}
from "@babylonjs/core";

export class Theme {

    public static initialize():
        void {

        let theme =
            localStorage.getItem(
                "theme"
            );

        if (
            theme === null
        ) {

            theme =
                window.matchMedia(
                    "(prefers-color-scheme: dark)"
                ).matches
                    ? "dark"
                    : "light";

            localStorage.setItem(
                "theme",
                theme
            );
        }

        let contrast =
            localStorage.getItem(
                "contrast"
            );

        if (
            contrast === null
        ) {

            contrast =
                "normal";

            localStorage.setItem(
                "contrast",
                contrast
            );
        }

        this.setTheme(
            theme
        );

        this.setContrast(
            contrast
        );

        this.initializeControls();

        this.updateControls();
    }

    private static initializeControls():
        void {

        const themeButton =
            document.getElementById(
                "themeToggleButton"
            );

        const contrastButton =
            document.getElementById(
                "contrastToggleButton"
            );

        if (
            themeButton instanceof
            HTMLButtonElement
        ) {

            themeButton.addEventListener(
                "click",
                () => {

                    this.toggleTheme();
                }
            );
        }

        if (
            contrastButton instanceof
            HTMLButtonElement
        ) {

            contrastButton.addEventListener(
                "click",
                () => {

                    this.toggleContrast();
                }
            );
        }
    }

    private static updateControls():
        void {

        const themeButton =
            document.getElementById(
                "themeToggleButton"
            );

        const contrastButton =
            document.getElementById(
                "contrastToggleButton"
            );

        const theme =
            localStorage.getItem(
                "theme"
            ) ?? "dark";

        const contrast =
            localStorage.getItem(
                "contrast"
            ) ?? "normal";

        if (
            themeButton instanceof
            HTMLButtonElement
        ) {

            const isDark =
                theme === "dark";

            themeButton.classList.toggle(
                "active",
                isDark
            );

            themeButton.setAttribute(
                "aria-pressed",
                String(
                    isDark
                )
            );

            themeButton.setAttribute(
                "aria-label",
                isDark
                    ? "Dark mode enabled"
                    : "Light mode enabled"
            );
        }

        if (
            contrastButton instanceof
            HTMLButtonElement
        ) {

            const isHighContrast =
                contrast === "high";

            contrastButton.classList.toggle(
                "active",
                isHighContrast
            );

            contrastButton.setAttribute(
                "aria-pressed",
                String(
                    isHighContrast
                )
            );

            contrastButton.setAttribute(
                "aria-label",
                isHighContrast
                    ? "High contrast enabled"
                    : "Normal contrast enabled"
            );
        }
    }

    public static toggleTheme():
        void {

        const current =
            localStorage.getItem(
                "theme"
            ) ?? "dark";

        this.setTheme(
            current === "dark"
                ? "light"
                : "dark"
        );

        this.updateControls();
    }

    public static toggleContrast():
        void {

        const current =
            localStorage.getItem(
                "contrast"
            ) ?? "normal";

        this.setContrast(
            current === "high"
                ? "normal"
                : "high"
        );

        this.updateControls();
    }

    public static setTheme(
        value: string
    ): void {

        localStorage.setItem(
            "theme",
            value
        );

        document.documentElement
            .setAttribute(
                "data-theme",
                value
            );
    }

    public static setContrast(
        value: string
    ): void {

        localStorage.setItem(
            "contrast",
            value
        );

        document.documentElement
            .setAttribute(
                "data-contrast",
                value
            );
    }

    public static getColorVariable(
        name: string
    ): string {

        const element =
            document.createElement(
                "div"
            );

        element.style.color =
            `var(${name})`;

        document.body.appendChild(
            element
        );

        const value =
            getComputedStyle(
                element
            ).color;

        element.remove();

        return value;
    }

    public static getNumberVariable(
        variableName: string
    ): number {

        return parseFloat(
            this.getPixelVariable(
                variableName
            )
        );
    }

    public static getPixelVariable(
        variableName: string
    ): string {

        return getComputedStyle(
            document.documentElement
        )
            .getPropertyValue(
                variableName
            )
            .trim();
    }
    
    //
    // Colour conversion
    //

    public static toColor3(
        color: string
    ): Color3 {

        const match =
            color.match(
                /\d+/g
            );

        if (
            !match ||
            match.length < 3
        ) {

            throw new Error(
                `Invalid color: ${color}`
            );
        }

        const r =
            Number(
                match[0]
            );

        const g =
            Number(
                match[1]
            );

        const b =
            Number(
                match[2]
            );

        return new Color3(
            r / 255,
            g / 255,
            b / 255
        );
    }

    public static toColor4(
        color: string
    ): Color4 {

        const match =
            color.match(
                /\d*\.?\d+/g
            );

        if (
            !match ||
            match.length < 3
        ) {

            throw new Error(
                `Invalid color: ${color}`
            );
        }

        const r =
            Number(
                match[0]
            );

        const g =
            Number(
                match[1]
            );

        const b =
            Number(
                match[2]
            );

        const a =
            match.length >= 4
                ? Number(
                    match[3]
                )
                : 1;

        return new Color4(
            r / 255,
            g / 255,
            b / 255,
            a
        );
    }

    public static getColor3(
        name: string
    ): Color3 {

        return this.toColor3(
            this.getColorVariable(
                name
            )
        );
    }

    public static getColor4(
        name: string
    ): Color4 {

        return this.toColor4(
            this.getColorVariable(
                name
            )
        );
    }

    //
    // sizing
    //

    public static get controlWidth():
        string {

        return this.getPixelVariable(
            "--control-width"
        );
    }

    //
    // Spacing
    //

    public static get spacingXs():
        string {

        return this.getPixelVariable(
            "--spacing-xs"
        );
    }

    public static get spacingSm():
        string {

        return this.getPixelVariable(
            "--spacing-sm"
        );
    }

    public static get spacingMd():
        string {

        return this.getPixelVariable(
            "--spacing-md"
        );
    }

    public static get spacingLg():
        string {

        return this.getPixelVariable(
            "--spacing-lg"
        );
    }

    public static get spacingXl():
        string {

        return this.getPixelVariable(
            "--spacing-xl"
        );
    }

    //
    // Shape
    //

    public static get buttonRadius():
        number {

        return this.getNumberVariable(
            "--button-radius"
        );
    }

    public static get panelRadius():
        number {

        return this.getNumberVariable(
            "--panel-radius"
        );
    }

    //
    // Borders
    //

    public static get borderWidth():
        number {

        return this.getNumberVariable(
            "--border-width"
        );
    }

    public static get squareButtonSize():
        string {

        return this.getPixelVariable(
            "--square-button-size"
        );
    }
    
    public static get negativeSpacingSm():
        string {

        return `-${
            parseFloat(
                this.spacingSm
            )
        }px`;
    }

    public static get metricRowHeight():
        number {

        return this.getNumberVariable(
            "--metric-row-height"
        );
    }
    public static get panelHeaderHeight():
        number {

        return this.getNumberVariable(
            "--panel-header-height"
        );
    }
    
    public static get panelFooterHeight():
        number {

        return this.getNumberVariable(
            "--panel-footer-height"
        );
    }


}
// CarrierRefitPanel.ts
// CREATED: 2026-12-03 08:10 NZDT

import {
    type CarrierLoadout,
    type LargeEquipment,
    type LoadoutSlot,
    type SmallEquipment,
    CARRIER_LIFT_COUNT,
    CARRIER_SECTION_COUNT,
    EQUIPMENT_INFO,
    SMALL_HARDPOINT_COUNT,
    smallHardpointSlot,
    slotContents,
}
from "@archipeligo/shared";

import {
    type CarrierConfigState,
    type CarrierConfigurator,
    type RefitHighlightTheme,
}
from "../objects/index.js";


/*
 * Player-facing strings.
 * TODO: move into Text (Text.refit.*) alongside the other panels.
 */

const REFIT_TEXT = {
    title: "Carrier refit",
    close: "Close carrier refit",
    droneBays: "Drone bays",
    deckLayout: "Deck layout",
    deckHint: "Bow on the left. Select here or on the ship. Drag fitted equipment on the ship to swap it.",
    nothingSelected: "Nothing selected",
    selectHint: "Select a deck section or a mount.",
    section: "Section",
    fore: "Fore",
    aft: "Aft",
    starboard: "starboard",
    port: "port",
    mount: "mount",
    pair: "pair",
    open: "Open",
    openDeck: "open deck",
    empty: "empty",
    fitPairs: "Fit small mounts in pairs",
    undo: "Undo",
    redo: "Redo",
    revert: "Revert",
    commit: "Commit refit",
    unsaved: "Unsaved changes. Commit to keep them.",
    saved: "Matches the saved loadout.",
} as const;


const SHORT_NAME: Record<LargeEquipment | SmallEquipment, string> = {
    command: "CMD",
    longRangeScanner: "SCAN",
    railgun: "RAIL",
    artillery: "ARTY",
    pointDefence: "PD",
    antiAir: "AA",
    beacon: "BCN",
    sensor: "SNS",
    smallTurret: "TUR",
};


/*
 * CSS custom properties that colour the 3D highlights on the ship.
 */

const HIGHLIGHT_TOKENS: Record<Exclude<keyof RefitHighlightTheme, "strength">, string> = {
    hover: "--refit-highlight-hover",
    selected: "--refit-highlight-selected",
    dropOk: "--refit-highlight-drop-ok",
    dropBad: "--refit-highlight-drop-bad",
};


/*
 * The DOM side of a carrier refit.
 *
 * CarrierConfigurator owns the 3D side (picking on the ship, highlights, the draft and
 * its history). This panel shows the deck map, the options for the selected slot and the
 * change buttons, and keeps the 3D highlight colours in step with the theme.
 *
 * Closing the panel throws away uncommitted changes.
 */

export class CarrierRefitPanel {

    private static element:
        HTMLElement | null =
            null;

    private static droneValue:
        HTMLSpanElement | null =
            null;

    private static sectionButtons:
        HTMLButtonElement[] =
            [];

    private static mountButtons:
        HTMLButtonElement[] =
            [];

    private static selectionHeading:
        HTMLHeadingElement | null =
            null;

    private static options:
        HTMLDivElement | null =
            null;

    private static message:
        HTMLParagraphElement | null =
            null;

    private static status:
        HTMLParagraphElement | null =
            null;

    private static pairToggle:
        HTMLInputElement | null =
            null;

    private static undoButton:
        HTMLButtonElement | null =
            null;

    private static redoButton:
        HTMLButtonElement | null =
            null;

    private static revertButton:
        HTMLButtonElement | null =
            null;

    private static commitButton:
        HTMLButtonElement | null =
            null;

    private static tooltip:
        HTMLDivElement | null =
            null;

    private static themeProbe:
        HTMLSpanElement | null =
            null;

    private static configurator:
        CarrierConfigurator | null =
            null;

    private static unsubscribe:
        (() => void) | null =
            null;

    private static themeObserver:
        MutationObserver | null =
            null;

    private static colourSchemeQuery:
        MediaQueryList | null =
            null;

    private static commitHandler:
        ((
            loadout: CarrierLoadout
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
            "carrierRefitPanel";

        panel.hidden =
            true;

        panel.setAttribute(
            "aria-labelledby",
            "carrierRefitPanelTitle"
        );


        /*
         * Header.
         */

        const header =
            this.create(
                "header",
                "carrier-refit-panel__header"
            );

        const title =
            this.create(
                "h2",
                "carrier-refit-panel__title",
                REFIT_TEXT.title
            );

        title.id =
            "carrierRefitPanelTitle";

        const closeButton =
            this.createButton(
                "carrier-refit-panel__close iconButton",
                "✕",
                () => {

                    this.hide();
                }
            );

        closeButton.setAttribute(
            "aria-label",
            REFIT_TEXT.close
        );

        header.append(
            title,
            closeButton
        );


        /*
         * Body.
         */

        const body =
            this.create(
                "div",
                "carrier-refit-panel__body"
            );


        const droneRow =
            this.create(
                "div",
                "carrier-refit-panel__metric"
            );

        const droneValue =
            this.create(
                "span",
                "carrier-refit-panel__metric-value"
            );

        droneValue.setAttribute(
            "aria-live",
            "polite"
        );

        droneRow.append(
            this.create(
                "span",
                "carrier-refit-panel__metric-label",
                REFIT_TEXT.droneBays
            ),
            droneValue
        );


        const deckHeading =
            this.create(
                "h3",
                "carrier-refit-panel__section-heading",
                REFIT_TEXT.deckLayout
            );

        const deckMap =
            this.buildDeckMap();

        const deckHint =
            this.create(
                "p",
                "carrier-refit-panel__hint",
                REFIT_TEXT.deckHint
            );


        const selectionHeading =
            this.create(
                "h3",
                "carrier-refit-panel__section-heading",
                REFIT_TEXT.nothingSelected
            );

        const options =
            this.create(
                "div",
                "carrier-refit-panel__options"
            );

        const message =
            this.create(
                "p",
                "carrier-refit-panel__message"
            );

        message.setAttribute(
            "role",
            "alert"
        );


        const toggleLabel =
            this.create(
                "label",
                "carrier-refit-panel__toggle"
            );

        const pairToggle =
            document.createElement(
                "input"
            );

        pairToggle.type =
            "checkbox";

        pairToggle.checked =
            true;

        pairToggle.addEventListener(
            "change",
            () => {

                if (
                    this.configurator
                ) {

                    this.configurator.mirrorSmall =
                        pairToggle.checked;
                }
            }
        );

        toggleLabel.append(
            pairToggle,
            REFIT_TEXT.fitPairs
        );


        const status =
            this.create(
                "p",
                "carrier-refit-panel__status"
            );

        status.setAttribute(
            "aria-live",
            "polite"
        );


        const themeProbe =
            this.create(
                "span"
            );

        themeProbe.hidden =
            true;


        body.append(
            droneRow,
            deckHeading,
            deckMap,
            deckHint,
            selectionHeading,
            options,
            message,
            toggleLabel,
            status,
            themeProbe
        );


        /*
         * Footer.
         */

        const footer =
            this.create(
                "footer",
                "carrier-refit-panel__footer"
            );

        const undoButton =
            this.createButton(
                "iconButton",
                "↶",
                () => {

                    this.configurator?.undo();
                }
            );

        undoButton.setAttribute(
            "aria-label",
            REFIT_TEXT.undo
        );

        undoButton.title =
            `${REFIT_TEXT.undo} (Ctrl+Z)`;

        const redoButton =
            this.createButton(
                "iconButton",
                "↷",
                () => {

                    this.configurator?.redo();
                }
            );

        redoButton.setAttribute(
            "aria-label",
            REFIT_TEXT.redo
        );

        redoButton.title =
            `${REFIT_TEXT.redo} (Ctrl+Y)`;

        const revertButton =
            this.createButton(
                "carrier-refit-panel__revert-button",
                REFIT_TEXT.revert,
                () => {

                    this.configurator?.revert();
                }
            );

        const commitButton =
            this.createButton(
                "carrier-refit-panel__commit-button",
                REFIT_TEXT.commit,
                () => {

                    this.commit();
                }
            );

        footer.append(
            undoButton,
            redoButton,
            revertButton,
            commitButton
        );


        panel.append(
            header,
            body,
            footer
        );


        /*
         * Tooltip over the ship (outside the panel so it can follow the pointer).
         */

        const tooltip =
            this.create(
                "div"
            );

        tooltip.id =
            "carrierRefitTooltip";

        tooltip.hidden =
            true;

        tooltip.setAttribute(
            "role",
            "tooltip"
        );


        document.body.append(
            panel,
            tooltip
        );


        this.element =
            panel;

        this.droneValue =
            droneValue;

        this.selectionHeading =
            selectionHeading;

        this.options =
            options;

        this.message =
            message;

        this.status =
            status;

        this.pairToggle =
            pairToggle;

        this.undoButton =
            undoButton;

        this.redoButton =
            redoButton;

        this.revertButton =
            revertButton;

        this.commitButton =
            commitButton;

        this.tooltip =
            tooltip;

        this.themeProbe =
            themeProbe;
    }


    public static onCommit(
        handler:
            (
                loadout: CarrierLoadout
            ) => void
    ): void {

        this.commitHandler =
            handler;
    }


    public static show(
        configurator: CarrierConfigurator
    ): void {

        if (
            !this.element
        ) {

            throw new Error(
                "CarrierRefitPanel has not been initialized."
            );
        }


        if (
            this.configurator !== configurator
        ) {

            this.unbind();

            this.configurator =
                configurator;

            this.unsubscribe =
                configurator.onChange(
                    (state) => {

                        this.render(
                            state
                        );
                    }
                );
        }


        configurator.enabled =
            true;

        this.watchTheme();

        this.refreshTheme();

        document.addEventListener(
            "keydown",
            this.handleKeyDown
        );

        document.addEventListener(
            "pointermove",
            this.handlePointerMove
        );

        this.render(
            configurator.state
        );

        this.element.hidden =
            false;
    }


    /*
     * Hides the panel and throws away uncommitted changes.
     */

    public static hide():
        void {

        if (
            !this.element
        ) {

            return;
        }


        const configurator =
            this.configurator;

        if (
            configurator
        ) {

            configurator.revert();

            configurator.select(
                null
            );

            configurator.enabled =
                false;
        }


        this.stopWatchingTheme();

        document.removeEventListener(
            "keydown",
            this.handleKeyDown
        );

        document.removeEventListener(
            "pointermove",
            this.handlePointerMove
        );

        if (
            this.tooltip
        ) {

            this.tooltip.hidden =
                true;
        }

        this.element.hidden =
            true;
    }


    /*
     * Re-reads the highlight colours from CSS and passes them to the 3D highlights.
     * Runs on show and whenever data-theme / data-contrast or the system colour scheme
     * changes; call it yourself if the theme changes some other way.
     */

    public static refreshTheme():
        void {

        if (
            !this.configurator ||
            !this.themeProbe
        ) {

            return;
        }


        const theme:
            Partial<RefitHighlightTheme> =
                {};

        for (
            const [key, token] of Object.entries(
                HIGHLIGHT_TOKENS
            ) as [keyof typeof HIGHLIGHT_TOKENS, string][]
        ) {

            const hex =
                this.resolveColour(
                    token
                );

            if (
                hex
            ) {

                theme[key] =
                    hex;
            }
        }


        const strength =
            Number.parseFloat(
                getComputedStyle(
                    document.documentElement
                ).getPropertyValue(
                    "--refit-highlight-strength"
                )
            );

        if (
            Number.isFinite(
                strength
            )
        ) {

            theme.strength =
                strength;
        }


        this.configurator.setHighlightTheme(
            theme
        );
    }


    public static dispose():
        void {

        this.hide();

        this.unbind();

        this.commitHandler =
            undefined;

        this.element?.remove();

        this.tooltip?.remove();

        this.element =
            null;

        this.droneValue =
            null;

        this.sectionButtons =
            [];

        this.mountButtons =
            [];

        this.selectionHeading =
            null;

        this.options =
            null;

        this.message =
            null;

        this.status =
            null;

        this.pairToggle =
            null;

        this.undoButton =
            null;

        this.redoButton =
            null;

        this.revertButton =
            null;

        this.commitButton =
            null;

        this.tooltip =
            null;

        this.themeProbe =
            null;
    }


    /*
     * Deck map: 7 columns (fore, sections 1–5, aft), bow on the left.
     * Row 1 starboard mounts, row 2 deck sections, row 3 port mounts.
     */

    private static buildDeckMap():
        HTMLDivElement {

        const map =
            this.create(
                "div",
                "carrier-refit-panel__deck-map"
            );

        map.setAttribute(
            "role",
            "group"
        );

        map.setAttribute(
            "aria-label",
            REFIT_TEXT.deckLayout
        );


        this.sectionButtons =
            [];

        this.mountButtons =
            Array<HTMLButtonElement>(
                SMALL_HARDPOINT_COUNT
            );


        const mountRow =
            (
                side: 0 | 1
            ) => {

                for (
                    let column = 0;
                    column < CARRIER_SECTION_COUNT + 2;
                    column++
                ) {

                    const index =
                        column * 2 +
                        side;

                    const button =
                        this.createButton(
                            "carrier-refit-panel__slot carrier-refit-panel__slot--mount",
                            "",
                            () => {

                                this.configurator?.select(
                                    {
                                        kind: "small",
                                        index,
                                    }
                                );
                            }
                        );

                    this.mountButtons[index] =
                        button;

                    map.appendChild(
                        button
                    );
                }
            };


        mountRow(
            0
        );


        map.appendChild(
            this.create(
                "span",
                "carrier-refit-panel__deck-end",
                REFIT_TEXT.fore.toUpperCase()
            )
        );

        for (
            let index = 0;
            index < CARRIER_SECTION_COUNT;
            index++
        ) {

            const button =
                this.createButton(
                    "carrier-refit-panel__slot carrier-refit-panel__slot--section",
                    "",
                    () => {

                        this.configurator?.select(
                            {
                                kind: "section",
                                index,
                            }
                        );
                    }
                );

            this.sectionButtons.push(
                button
            );

            map.appendChild(
                button
            );
        }

        map.appendChild(
            this.create(
                "span",
                "carrier-refit-panel__deck-end",
                REFIT_TEXT.aft.toUpperCase()
            )
        );


        mountRow(
            1
        );


        return map;
    }


    private static render(
        state: CarrierConfigState
    ): void {

        const configurator =
            this.configurator;

        if (
            !configurator ||
            !this.droneValue ||
            !this.selectionHeading ||
            !this.options ||
            !this.message ||
            !this.status ||
            !this.pairToggle ||
            !this.undoButton ||
            !this.redoButton ||
            !this.revertButton ||
            !this.commitButton
        ) {

            return;
        }


        const { draft, selected } =
            state;


        this.droneValue.textContent =
            `${state.summary.droneBays} / ${CARRIER_LIFT_COUNT}`;


        /*
         * Deck map.
         */

        this.sectionButtons.forEach(
            (button, index) => {

                const equipment =
                    draft.sections[index] ?? null;

                const slot:
                    LoadoutSlot =
                        {
                            kind: "section",
                            index,
                        };

                button.textContent =
                    `${index + 1} · ${equipment === null ? REFIT_TEXT.open.toUpperCase() : SHORT_NAME[equipment]}`;

                button.classList.toggle(
                    "carrier-refit-panel__slot--open",
                    equipment === null
                );

                button.setAttribute(
                    "aria-pressed",
                    String(
                        this.isSelected(
                            slot,
                            state,
                            configurator.mirrorSmall
                        )
                    )
                );

                button.setAttribute(
                    "aria-label",
                    this.describeSlot(
                        slot,
                        draft
                    )
                );
            }
        );

        this.mountButtons.forEach(
            (button, index) => {

                const equipment =
                    draft.smallHardpoints[index] ?? null;

                const slot:
                    LoadoutSlot =
                        {
                            kind: "small",
                            index,
                        };

                button.textContent =
                    equipment === null ?
                        "–" :
                        SHORT_NAME[equipment];

                button.setAttribute(
                    "aria-pressed",
                    String(
                        this.isSelected(
                            slot,
                            state,
                            configurator.mirrorSmall
                        )
                    )
                );

                button.setAttribute(
                    "aria-label",
                    this.describeSlot(
                        slot,
                        draft
                    )
                );
            }
        );


        /*
         * Options for the selected slot.
         * Rebuilt each time; keyboard focus returns to the same option.
         */

        const focused =
            document.activeElement instanceof HTMLElement &&
            this.options.contains(
                document.activeElement
            ) ?
                document.activeElement.dataset.equipment :
                undefined;

        this.options.replaceChildren();

        if (
            !selected
        ) {

            this.selectionHeading.textContent =
                REFIT_TEXT.nothingSelected;

            this.options.appendChild(
                this.create(
                    "p",
                    "carrier-refit-panel__hint",
                    REFIT_TEXT.selectHint
                )
            );
        }
        else {

            const pair =
                selected.kind === "small" &&
                configurator.mirrorSmall;

            this.selectionHeading.textContent =
                pair ?
                    `${this.slotLabel(selected)} (${REFIT_TEXT.pair})` :
                    this.slotLabel(selected);

            for (
                const option of configurator.options()
            ) {

                const key =
                    option.equipment ?? "none";

                const button =
                    this.createButton(
                        "carrier-refit-panel__option",
                        "",
                        () => {

                            configurator.place(
                                option.equipment
                            );
                        }
                    );

                button.dataset.equipment =
                    key;

                button.disabled =
                    !option.allowed &&
                    !option.current;

                button.classList.toggle(
                    "carrier-refit-panel__option--current",
                    option.current
                );

                if (
                    option.current
                ) {

                    button.setAttribute(
                        "aria-current",
                        "true"
                    );
                }

                const name =
                    this.create(
                        "span",
                        "carrier-refit-panel__option-name",
                        option.current ?
                            `${option.info.name} ✓` :
                            option.info.name
                    );

                const refused =
                    !option.allowed &&
                    !option.current;

                const note =
                    this.create(
                        "span",
                        refused ?
                            "carrier-refit-panel__option-note carrier-refit-panel__option-note--refused" :
                            "carrier-refit-panel__option-note",
                        refused ?
                            option.reason ?? "" :
                            option.info.blurb
                    );

                button.append(
                    name,
                    note
                );

                this.options.appendChild(
                    button
                );
            }

            if (
                focused
            ) {

                this.options.querySelector<HTMLButtonElement>(
                    `[data-equipment="${focused}"]`
                )?.focus();
            }
        }


        /*
         * Messages, toggles and change buttons.
         */

        this.message.textContent =
            state.lastError ?? "";

        this.pairToggle.checked =
            configurator.mirrorSmall;

        this.undoButton.disabled =
            !state.canUndo;

        this.redoButton.disabled =
            !state.canRedo;

        this.revertButton.disabled =
            !state.dirty;

        this.commitButton.disabled =
            !state.dirty;

        this.status.textContent =
            state.dirty ?
                REFIT_TEXT.unsaved :
                REFIT_TEXT.saved;

        this.status.classList.toggle(
            "carrier-refit-panel__status--dirty",
            state.dirty
        );


        this.renderTooltip(
            state
        );
    }


    private static renderTooltip(
        state: CarrierConfigState
    ): void {

        if (
            !this.tooltip
        ) {

            return;
        }

        if (
            !state.hovered
        ) {

            this.tooltip.hidden =
                true;

            return;
        }

        this.tooltip.textContent =
            this.describeSlot(
                state.hovered,
                state.draft
            );

        this.tooltip.hidden =
            false;
    }


    private static commit():
        void {

        if (
            !this.configurator
        ) {

            return;
        }

        const loadout =
            this.configurator.commit();

        this.commitHandler?.(
            loadout
        );
    }


    private static unbind():
        void {

        this.unsubscribe?.();

        this.unsubscribe =
            null;

        this.configurator =
            null;
    }


    /*
     * Theme tracking.
     */

    private static watchTheme():
        void {

        if (
            this.themeObserver
        ) {

            return;
        }

        this.themeObserver =
            new MutationObserver(
                () => {

                    this.refreshTheme();
                }
            );

        this.themeObserver.observe(
            document.documentElement,
            {
                attributes: true,
                attributeFilter: [
                    "data-theme",
                    "data-contrast",
                    "class",
                    "style",
                ],
            }
        );

        this.colourSchemeQuery =
            window.matchMedia(
                "(prefers-color-scheme: dark)"
            );

        this.colourSchemeQuery.addEventListener(
            "change",
            this.handleSchemeChange
        );
    }


    private static stopWatchingTheme():
        void {

        this.themeObserver?.disconnect();

        this.themeObserver =
            null;

        this.colourSchemeQuery?.removeEventListener(
            "change",
            this.handleSchemeChange
        );

        this.colourSchemeQuery =
            null;
    }


    private static handleSchemeChange =
        (): void => {

            CarrierRefitPanel.refreshTheme();
        };


    /*
     * Resolves a colour token (including light-dark()) to #rrggbb by letting the browser
     * compute it on a hidden probe element.
     */

    private static resolveColour(
        token: string
    ): string | null {

        if (
            !this.themeProbe
        ) {

            return null;
        }

        this.themeProbe.style.color =
            "";

        this.themeProbe.style.color =
            `var(${token})`;

        const match =
            getComputedStyle(
                this.themeProbe
            ).color.match(
                /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/
            );

        if (
            !match
        ) {

            return null;
        }

        return "#" +
            match
                .slice(
                    1,
                    4
                )
                .map(
                    (channel) =>
                        Math.round(
                            Number(
                                channel
                            )
                        )
                            .toString(
                                16
                            )
                            .padStart(
                                2,
                                "0"
                            )
                )
                .join(
                    ""
                );
    }


    /*
     * Keyboard and pointer.
     */

    private static handleKeyDown =
        (
            event: KeyboardEvent
        ): void => {

            const configurator =
                CarrierRefitPanel.configurator;

            const target =
                event.target;

            // leave typing in form fields alone (the target may be the document itself)
            if (
                !configurator ||
                (
                    target instanceof Element &&
                    target.closest(
                        "input, select, textarea, [contenteditable]"
                    )
                )
            ) {

                return;
            }

            const key =
                event.key.toLowerCase();

            const command =
                event.ctrlKey ||
                event.metaKey;

            if (
                command &&
                key === "z"
            ) {

                event.preventDefault();

                if (
                    event.shiftKey
                ) {

                    configurator.redo();
                }
                else {

                    configurator.undo();
                }
            }
            else if (
                command &&
                key === "y"
            ) {

                event.preventDefault();

                configurator.redo();
            }
            else if (
                (
                    key === "delete" ||
                    key === "backspace"
                ) &&
                configurator.state.selected
            ) {

                event.preventDefault();

                configurator.place(
                    null
                );
            }
            else if (
                key === "escape"
            ) {

                if (
                    configurator.state.selected
                ) {

                    configurator.select(
                        null
                    );
                }
                else {

                    CarrierRefitPanel.hide();
                }
            }
        };


    private static handlePointerMove =
        (
            event: PointerEvent
        ): void => {

            const tooltip =
                CarrierRefitPanel.tooltip;

            if (
                !tooltip ||
                tooltip.hidden
            ) {

                return;
            }

            tooltip.style.left =
                `${event.clientX + 14}px`;

            tooltip.style.top =
                `${event.clientY + 14}px`;
        };


    /*
     * Labels.
     */

    private static isSelected(
        slot: LoadoutSlot,
        state: CarrierConfigState,
        mirror: boolean
    ): boolean {

        const selected =
            state.selected;

        if (
            !selected ||
            selected.kind !== slot.kind
        ) {

            return false;
        }

        if (
            selected.index === slot.index
        ) {

            return true;
        }

        // a pair is fitted together, so show both mounts as selected
        return slot.kind === "small" &&
            mirror &&
            (selected.index ^ 1) === slot.index;
    }


    private static slotLabel(
        slot: LoadoutSlot
    ): string {

        if (
            slot.kind === "section"
        ) {

            return `${REFIT_TEXT.section} ${slot.index + 1}`;
        }

        const hardpoint =
            smallHardpointSlot(
                slot.index
            );

        const side =
            hardpoint.side === "starboard" ?
                REFIT_TEXT.starboard :
                REFIT_TEXT.port;

        const zone =
            hardpoint.zone === "fore" ?
                REFIT_TEXT.fore :
                hardpoint.zone === "aft" ?
                    REFIT_TEXT.aft :
                    `${REFIT_TEXT.section} ${(hardpoint.section ?? 0) + 1}`;

        return `${zone} ${side} ${REFIT_TEXT.mount}`;
    }


    private static describeSlot(
        slot: LoadoutSlot,
        loadout: CarrierLoadout
    ): string {

        const equipment =
            slotContents(
                loadout,
                slot
            );

        const contents =
            equipment !== null ?
                EQUIPMENT_INFO[equipment].name :
                slot.kind === "section" ?
                    REFIT_TEXT.openDeck :
                    REFIT_TEXT.empty;

        return `${this.slotLabel(slot)}: ${contents}`;
    }


    /*
     * DOM helpers.
     */

    private static create<K extends keyof HTMLElementTagNameMap>(
        tag: K,
        className?: string,
        text?: string
    ): HTMLElementTagNameMap[K] {

        const element =
            document.createElement(
                tag
            );

        if (
            className
        ) {

            element.className =
                className;
        }

        if (
            text !== undefined
        ) {

            element.textContent =
                text;
        }

        return element;
    }


    private static createButton(
        className: string,
        text: string,
        onClick: () => void
    ): HTMLButtonElement {

        const button =
            this.create(
                "button",
                className,
                text
            );

        button.type =
            "button";

        button.addEventListener(
            "click",
            onClick
        );

        return button;
    }
}

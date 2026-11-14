import {
    Logger,
    Text
}
from "@archipeligo/shared";

import type {
    ProgressState
}
from "@archipeligo/shared";


export class ProgressWidget {

    private readonly progress:
        HTMLProgressElement;

    private readonly title:
        HTMLDivElement;

    private readonly phase:
        HTMLDivElement;

    private readonly container:
        HTMLElement;

    private visible =
        false;

    private static readonly FadeMs =
        300;

    private static readonly CompletionDelayMs =
        1500;


    public constructor(
        container:
            HTMLElement
    ) {

        this.container =
            container;

        this.container.style.opacity =
            "0";

        this.container.style.transition =
            `opacity ${ProgressWidget.FadeMs}ms ease`;

        this.container.style.display =
            "none";

        this.title =
            document.createElement(
                "div"
            );

        this.progress =
            document.createElement(
                "progress"
            );

        this.phase =
            document.createElement(
                "div"
            );

        this.progress.max =
            100;

        this.progress.style.width =
            "100%";

        container.appendChild(
            this.title
        );

        container.appendChild(
            this.progress
        );

        container.appendChild(
            this.phase
        );

        this.hide();
    }


    public show():
        void {

        if (
            this.visible
        ) {

            return;
        }

        this.visible =
            true;

        this.container.style.display =
            "block";

        requestAnimationFrame(
            () => {

                this.container.style.opacity =
                    "1";
            }
        );
    }


    public hide():
        void {

        if (
            !this.visible
        ) {

            return;
        }

        this.visible =
            false;

        this.container.style.opacity =
            "0";

        window.setTimeout(
            () => {

                this.container.style.display =
                    "none";
            },
            ProgressWidget.FadeMs
        );
    }


    public complete():
        void {

        window.setTimeout(
            () => {

                this.hide();
            },
            ProgressWidget.CompletionDelayMs
        );
    }


    public update(
        state: ProgressState
    ): void {

        const phase =
            state.completed
                ? Text.get(
                    Text.status.complete
                )
                : Text.get(
                    state.phase
                );

        //
        // Logging is developer-facing and remains
        // independent of localisation.
        //

        const message =
            `[${state.title}] ` +
            `${state.percent}% ` +
            `${state.phase}`;

        if (
            state.completed
        ) {

            Logger.info(
                `✔ ${state.title} Complete`
            );
        }
        else {

            Logger.debug(
                message
            );
        }

        this.title.textContent =
            `${state.title} (${state.percent}%)`;

        this.progress.value =
            state.percent;

        this.phase.textContent =
            phase;
    }
}
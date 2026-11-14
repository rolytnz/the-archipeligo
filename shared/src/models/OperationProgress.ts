import {
    Logger
}
from "../logging/Logger.js";

import type {
    ProgressState
}
from "../types/ProgressState.js";

export class OperationProgress {

    private readonly state:
        ProgressState;

    public constructor(
        operationId: string,
        operationType: string,
        title: string
    ) {

        this.state = {

            operationId,

            operationType,

            title,

            phase:
                "Starting",

            percent:
                0,

            completed:
                false,

            startedAt:
                new Date()
        };
    }

    public update(
        percent: number,
        phase: string
    ): void {

        Logger.debug(
            `Progress Update ${percent}% ${phase}`
        );

        this.state.percent =
            Math.max(
                0,
                Math.min(
                    100,
                    percent
                )
            );

        this.state.phase =
            phase;
    }

    public complete():
        void {

        Logger.debug(
            "Progress Update 100% Complete"
        );

        this.state.percent =
            100;

        this.state.phase =
            "Complete";

        this.state.completed =
            true;
    }

    public getState():
        ProgressState {

        return {
            ...this.state
        };
    }
}
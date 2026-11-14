import {
    ProgressWidget
}
from "@/ui/index.js";

import {
    ProgressClientService
}
from "./ProgressClientService.js";

export class ProgressTrackingService {

    private timer:
        number | null =
            null;

    public constructor(
        private readonly client:
            ProgressClientService,
        private readonly widget:
            ProgressWidget
    ) {
    }

    public start(
        operationId: string
    ): void {

        this.widget.show();

        this.stop();

        this.timer =
            window.setInterval(
                async () => {

                    try {

                        const progress =
                            await this.client.get(
                                operationId
                            );

                        this.widget.update(
                            progress
                        );

                        if (
                            progress.completed
                        ) {

                            this.stop();

                            this.widget.complete();
                        }
                    }
                    catch (
                        error
                    ) {

                        console.error(
                            error
                        );
                    }
                },
                100
            );
    }

    public stop():
        void {

        if (
            this.timer === null
        ) {

            return;
        }

        clearInterval(
            this.timer
        );

        this.timer =
            null;
    }
}
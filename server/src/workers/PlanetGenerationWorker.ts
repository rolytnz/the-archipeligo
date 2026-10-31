import {
    parentPort
}
from "node:worker_threads";

import {
    PlanetGenerator
}
from "../world/generators/PlanetGenerator.js";

if (
    !parentPort
) {

    throw new Error(
        "PlanetGenerationWorker requires a parent port."
    );
}

const port =
    parentPort;

port.on(
    "message",
    (
        message: {
            seed: bigint;
        }
    ) => {

        try {

            const generator =
                new PlanetGenerator();

            const result =
                generator.generate(
                    message.seed,
                    (
                        percent: number,
                        phase: string
                    ) => {

                        port.postMessage({

                            type:
                                "progress",

                            percent,

                            phase
                        });
                    }
                );

            port.postMessage({

                type:
                    "complete",

                result
            });
        }
        catch (
            error: unknown
        ) {

            port.postMessage({

                type:
                    "error",

                message:
                    error instanceof Error
                        ? error.message
                        : String(
                            error
                        )
            });
        }
    }
);
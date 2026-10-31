import {
    Worker
}
from "node:worker_threads";

import path
from "node:path";

import {
    fileURLToPath
}
from "node:url";

import type {
    PlanetGenerationResult
}
from "@archipeligo/shared";

const __filename =
    fileURLToPath(
        import.meta.url
    );

const __dirname =
    path.dirname(
        __filename
    );

export class PlanetGenerationWorkerService {

    public async generatePlanet(
        seed: bigint,
        onProgress: (
            percent: number,
            phase: string
        ) => void
    ): Promise<PlanetGenerationResult> {

        return new Promise(
            (
                resolve,
                reject
            ) => {

                const worker =
                    new Worker(
                        path.resolve(
                            __dirname,
                            "../workers/PlanetGenerationWorker.js"
                        )
                    );

                worker.on(
                    "message",
                    message => {

                        switch (
                            message.type
                        ) {

                            case "progress":

                                onProgress(
                                    message.percent,
                                    message.phase
                                );

                                break;

                            case "complete":

                                resolve(
                                    message.result
                                );

                                void worker.terminate();

                                break;

                            case "error":

                                reject(
                                    new Error(
                                        message.message
                                    )
                                );

                                void worker.terminate();

                                break;
                        }
                    }
                );

                worker.on(
                    "error",
                    reject
                );

                worker.postMessage({

                    seed
                });
            }
        );
    }
}
import "dotenv/config";

import path from "node:path";

import Fastify from "fastify";

import fastifyStatic
from "@fastify/static";

import {
    PlanetGenerator,
}
from "./world/generators/PlanetGenerator.js";

import {
    PostgresPlanetRepository,
    PostgresRegionRepository,
    PostgresCellRepository,
    PostgresPlanetMeshRepository,
    PostgresGameRepository,
    PostgresTravelRepository
}
from "@/infrastructure/postgres/index.js";

import {
    DatabaseFactory
}
from "./infrastructure/DatabaseFactory.js";

import {
    PlanetGenerationWorkerService
}
from "@/services/index.js";

import {
    Logger,
    LogLevel,
    ProgressService
}
from "@archipeligo/shared";

//
//start
//

Logger.setLevel(
    LogLevel.Debug
);

function serializeForJson(
    value: unknown
): unknown {

    return JSON.parse(
        JSON.stringify(
            value,
            (
                _key,
                item
            ) =>
                typeof item ===
                "bigint"

                    ? item.toString()

                    : item
        )
    );
}

const fastify =
    Fastify({

        logger: true,

        bodyLimit:
            100 * 1024 * 1024
    });

const planetGenerator =
    new PlanetGenerator();

const planetRepository =
    new PostgresPlanetRepository();

const regionRepository =
    new PostgresRegionRepository();

const cellRepository =
    new PostgresCellRepository();

const meshRepository =
    new PostgresPlanetMeshRepository();

const gameRepository =
    new PostgresGameRepository();

const travelRepository =
    new PostgresTravelRepository();

    const progressService =
    new ProgressService()
//
// Generate + Save Planet
//

fastify.get(
    "/api/planet",
    async (
        _request,
        reply
    ) => {

        try {

            const progress =
                progressService.create(
                    "planet-generation",
                    "planet",
                    "Planet Generation"
                );

            Logger.info(
                "Generating planet..."
            );

            progress.update(
                0,
                "Starting"
            );

            const workerService =
                new PlanetGenerationWorkerService();

            const result =
                await workerService
                    .generatePlanet(
                        BigInt(
                            Date.now()
                        ),
                        (
                            percent: number,
                            phase: string
                        ) => {

                            progress.update(
                                percent,
                                phase
                            );
                        }
                    );

            Logger.info(
                `Planet generated. ${result.planet.id}`
            );

            progress.update(
                92,
                "Saving Planet"
            );

            await planetRepository.save(
                result.planet
            );

            progress.update(
                94,
                "Saving Regions"
            );

            await regionRepository.save(
                result.planet.id,
                result.regions
            );

            progress.update(
                97,
                "Saving Cells"
            );

            await cellRepository.save(
                result.planet.id,
                result.mesh.cells,
                result.mesh.neighbors
            );

            progress.update(
                99,
                "Saving Mesh"
            );

            await meshRepository.save(
                result.planet.id,
                result.mesh
            );

            progress.complete();

            return JSON.parse(
                JSON.stringify(
                    result,
                    (
                        _key,
                        value
                    ) =>
                        typeof value ===
                        "bigint"

                            ? value.toString()

                            : value
                )
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Planet generation failed."
            );

            Logger.error(
                error
            );

            if (
                error instanceof Error
            ) {

                Logger.error(
                    error.message
                );

                Logger.error(
                    error.stack
                );
            }

            return reply
                .status(500)
                .send({

                    success: false,

                    message:
                        "Planet generation failed."
                });
        }
    }
);

fastify.get(
    "/api/planets",
    async (
        _request,
        reply
    ) => {

        try {

            const planets =
                await planetRepository.list();

            return serializeForJson(
                planets
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to list planets."
            );

            Logger.error(
                error
            );

            return reply
                .status(500)
                .send({

                    message:
                        "Failed to list planets."
                });
        }
    }
);

fastify.get(
    "/api/planet/:id",
    async (
        request,
        reply
    ) => {

        try {

            const {
                id
            } =
                request.params as {

                    id: string;
                };

            const planet =
    await planetRepository.load(
        id
    );

            if (!planet) {

                return reply
                    .status(404)
                    .send({

                        message:
                            "Planet not found."
                    });
            }

            const regions =
                await regionRepository.loadAll(
                    id
                );

            const mesh =
                await meshRepository.load(
                    id
                );

            const cells =
                await cellRepository.loadAll(
                    id
                );

            if (
                mesh
            ) {
                mesh.cells =
                    cells;
            }

            const result = {

                planet,

                regions,

                mesh
            };

            Logger.info(
                "Loaded planet",
                {
                    regions:
                        regions.length,

                    cells:
                        mesh?.cells.length,

                    vertices:
                        mesh?.vertices.length,

                    indices:
                        mesh?.indices.length
                }
            )

            return serializeForJson(
                result
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to load planet."
            );

            Logger.error(
                error
            );

            return reply
                .status(500)
                .send({

                    message:
                        "Failed to load planet."
                });
        }
    }
);

//
// Health Check
//

fastify.get(
    "/api/health",
    async () => {

        return {

            status: "ok"
        };
    }
);

//
// Progress Bar
//

fastify.get(
    "/api/progress/:operationId",
    async (
        request,
        reply
    ) => {

        const {
            operationId
        } =
            request.params as {

                operationId:
                    string;
            };

        const operation =
            progressService.get(
                operationId
            );

        if (
            !operation
        ) {

            return reply
                .status(404)
                .send({

                    message:
                        "Progress operation not found."
                });
        }

        return operation
            .getState();
    }
);

//
// Graceful Shutdown
//

async function shutdown(
    signal: string
): Promise<void> {

    try {

        Logger.info(
            `Received ${signal}.`
        );

        await fastify.close();

        await DatabaseFactory.shutdown();

        Logger.info(
            "Shutdown complete."
        );

        process.exit(
            0
        );
    }
    catch (
        error
    ) {

        Logger.error(
            "Shutdown failed."
        );

        Logger.error(
            error
        );

        process.exit(
            1
        );
    }
}

process.on(
    "SIGINT",
    () => {

        void shutdown(
            "SIGINT"
        );
    }
);

process.on(
    "SIGTERM",
    () => {

        void shutdown(
            "SIGTERM"
        );
    }
);

//
// Startup
//

async function start():
    Promise<void> {

    try {

        Logger.info(
            "Testing database connection..."
        );

        await DatabaseFactory.testConnection();

        Logger.info(
            "Database connection verified."
        );

        await fastify.register(
            fastifyStatic,
            {
                root: path.join(
                    process.cwd(),
                    "public"
                )
            }
        );

        const port =
            Number(
                process.env.PORT ??
                3000
            );

        await fastify.listen({

            host:
                "0.0.0.0",

            port
        });

        Logger.info(
            `Archipeligo server started on port ${port}.`
        );
    }
    catch (
        error
    ) {

        Logger.error(
            "Server startup failed."
        );

        Logger.error(
            error
        );

        process.exit(
            1
        );
    }
}

start();
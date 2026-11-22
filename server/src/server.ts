import "dotenv/config";

import path from "node:path";

import Fastify from "fastify";

import fastifyStatic
from "@fastify/static";

import {
    PostgresCellRepository,
    PostgresGameRepository,
    PostgresPlanetRepository,
    PostgresPlanetMeshRepository,
    PostgresPlayerProfileRepository,
    PostgresRegionRepository
}
from "@/infrastructure/postgres/index.js";

import {
    DatabaseFactory
}
from "@/infrastructure/index.js";

import {
    PlanetGenerationWorkerService
}
from "@/services/index.js";

import {
    DEFAULT_PLAYER_PROFILE,
    Logger,
    LogLevel,
    PlayerProfileService,
    ProgressService,
    WorldPosition
}
from "@archipeligo/shared";

import type {
    Cell,
    Game,
    Region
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

function getStartingCell(
    region: Region,
    cells: Cell[]
): Cell {

    const regionCells =
        cells.filter(
            (
                cell: Cell
            ) =>
                cell.regionId ===
                region.id
        );

    const firstCell =
        regionCells[0];

    if (
        !firstCell
    ) {

        throw new Error(
            `Region '${region.id}' contains no cells.`
        );
    }

    let closestCell =
        firstCell;

    let closestDistance =
        closestCell.center.angularDistanceTo(
            region.site
        );

    for (
        const cell
        of regionCells
    ) {

        const distance =
            cell.center.angularDistanceTo(
                region.site
            );

        if (
            distance <
            closestDistance
        ) {

            closestDistance =
                distance;

            closestCell =
                cell;
        }
    }

    return closestCell;
}

// database

const cellRepository =
    new PostgresCellRepository();

const meshRepository =
    new PostgresPlanetMeshRepository();

const gameRepository =
    new PostgresGameRepository();

const planetRepository =
    new PostgresPlanetRepository();
    
const playerRepository =
    new PostgresPlayerProfileRepository();

const regionRepository =
    new PostgresRegionRepository();

const progressService =
    new ProgressService();

const fastify =
    Fastify({

        logger: false,

        bodyLimit:
            100 * 1024 * 1024
    });

// Generate + Save Planet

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
                42,
                "Saving Planet"
            );

            await planetRepository.save(
                result.planet
            );

            progress.update(
                43,
                "Saving Regions"
            );

            await regionRepository.save(
                result.planet.id,
                result.regions
            );

            progress.update(
                44,
                "Saving Cells"
            );

            await cellRepository.save(
                result.planet.id,
                result.mesh.cells,
                result.mesh.neighbors
            );

            progress.update(
                97,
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

//load list of planets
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

// load a specific planet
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
// Current player profile
//
fastify.get(
    "/api/profile",
    async () => {

        return serializeForJson(
            PlayerProfileService.current
        );
    }
);

//api health check
fastify.get(
    "/api/health",
    async () => {

        return {

            status: "ok"
        };
    }
);

fastify.get(
    "/api/game/:planetId/:playerId",
    async (
        request,
        reply
    ) => {

        try {

            const {
                planetId,
                playerId,
            } =
                request.params as {

                    planetId: string;

                    playerId: string;
                };

            const game =
                await gameRepository.load(
                    planetId,
                    playerId
                );

            if (
                !game
            ) {

                return reply
                    .status(404)
                    .send();
            }

            return serializeForJson(
                game
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to load game."
            );

            Logger.error(
                error
            );

            return reply
                .status(500)
                .send({

                    message:
                        "Failed to load game."
                });
        }
    }
);

fastify.post(
    "/api/game/:planetId/:playerId",
    async (
        request,
        reply
    ) => {

        try {

            const {
                planetId,
                playerId,
            } =
                request.params as {

                    planetId: string;

                    playerId: string;
                };
        
            const {
                regionId
            } =
                request.body as {

                    regionId: string;
                };

            Logger.info(
                `Creating game for player '${playerId}' on planet '${planetId}' in region '${regionId}'.`
            );

            const exists =
                await gameRepository.exists(
                    planetId,
                    playerId
                );

            if (
                exists
            ) {

                return reply
                    .status(409)
                    .send({

                        message:
                            "Expedition already exists."
                    });
            }

            const regions =
                await regionRepository.loadAll(
                    planetId
                );

            const region =
                regions.find(
                    (
                        item: Region
                    ) =>
                        item.id ===
                        regionId
                );

            if (
                !region
            ) {

                return reply
                    .status(404)
                    .send({

                        message:
                            "Region not found."
                    });
            }

            const cells =
                await cellRepository.loadAll(
                    planetId
                );

            const startingCell =
                getStartingCell(
                    region,
                    cells
                );

            const exploredCells =
                new Uint8Array(
                    Math.ceil(
                        cells.length /
                        8
                    )
                );

            const byteIndex =
                Math.floor(
                    startingCell.id /
                    8
                );

            const bitIndex =
                startingCell.id %
                8;

            const currentValue =
                exploredCells[
                    byteIndex
                ];

            if (
                currentValue === undefined
            ) {

                throw new Error(
                    `Invalid bitmap index ${byteIndex}`
                );
            }

            exploredCells[
                byteIndex
            ] =
                currentValue |
                (
                    1 << bitIndex
                );

            const game: Game = {

                planetId,

                playerId,

                playerPosition:
                    startingCell.center,

                playerHeading:
                    0,
                    
                currentCellId:
                    startingCell.id,

                exploredCells
            };

            await gameRepository.save(
                game
            );

            const profile =
                await playerRepository.load(
                    playerId
                );

            if (
                profile &&
                !profile
                    .expeditionPlanetIds
                    .includes(
                        planetId
                    )
            ) {

                profile
                    .expeditionPlanetIds
                    .push(
                        planetId
                    );

                await playerRepository.save(
                    profile
                );

                PlayerProfileService.current =
                    profile;
            }

            Logger.info(
                `Created expedition for player '${playerId}' on planet '${planetId}'.`
            );

            return serializeForJson({

                ...game,

                exploredCells:
                    Array.from(
                        game.exploredCells
                    )
            });
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to create game."
            );

            Logger.error(
                error
            );

            return reply
                .status(500)
                .send({

                    message:
                        "Failed to create game."
                });
        }
    }
);

fastify.put(
    "/api/game/:planetId/:playerId",
    async (
        request,
        reply
    ) => {

        try {

            const {
                planetId,
                playerId
            } =
                request.params as {

                    planetId:
                        string;

                    playerId:
                        string;
                };


            const body =
                request.body as {

                    playerPosition: {

                        bearing:
                            number;

                        elevation:
                            number;
                    };

                    playerHeading:
                        number;

                    currentCellId:
                        number;

                    exploredCells:
                        number[];
                };


            if (
                !body ||
                !body.playerPosition ||
                !Number.isFinite(
                    body.playerPosition.bearing
                ) ||
                !Number.isFinite(
                    body.playerPosition.elevation
                ) ||
                !Number.isFinite(
                    body.playerHeading
                ) ||
                !Number.isInteger(
                    body.currentCellId
                ) ||
                !Array.isArray(
                    body.exploredCells
                )
            ) {

                return reply
                    .status(
                        400
                    )
                    .send({
                        message:
                            "Invalid game state."
                    });
            }


            const existingGame =
                await gameRepository.load(
                    planetId,
                    playerId
                );


            if (
                !existingGame
            ) {

                return reply
                    .status(
                        404
                    )
                    .send({
                        message:
                            "Expedition not found."
                    });
            }

            const currentCell =
                await cellRepository.findById(
                    planetId,
                    body.currentCellId
                );


            if (
                !currentCell
            ) {

                return reply
                    .status(
                        404
                    )
                    .send({
                        message:
                            "Current cell not found."
                    });
            }


            const exploredCells =
                new Uint8Array(
                    body.exploredCells
                );


            const byteIndex =
                Math.floor(
                    body.currentCellId /
                    8
                );

            const bitIndex =
                body.currentCellId %
                8;

            const currentValue =
                exploredCells[
                    byteIndex
                ];


            if (
                currentValue ===
                    undefined
            ) {

                return reply
                    .status(
                        400
                    )
                    .send({
                        message:
                            "Exploration bitmap does not contain the current cell."
                    });
            }


            const currentCellIsExplored =
                (
                    currentValue &
                    (
                        1 <<
                        bitIndex
                    )
                ) !==
                0;


            if (
                !currentCellIsExplored
            ) {

                return reply
                    .status(
                        400
                    )
                    .send({
                        message:
                            "Current cell is not marked as explored."
                    });
            }


            const game: Game = {

                ...existingGame,

                playerPosition:
                    new WorldPosition(
                        body.playerPosition.bearing,
                        body.playerPosition.elevation
                    ),

                playerHeading:
                    body.playerHeading,

                currentCellId:
                    body.currentCellId,

                exploredCells
            };


            Logger.debug(
                `Saving carrier heading ` +
                `${game.playerHeading.toFixed(
                    1
                )}° in cell ` +
                `${game.currentCellId}.`
            );


            await gameRepository.save(
                game
            );


            Logger.info(
                `Saved expedition for player '${playerId}' ` +
                `on planet '${planetId}' in cell ` +
                `'${game.currentCellId}'.`
            );


            return reply
                .status(
                    204
                )
                .send();
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to save game."
            );

            Logger.error(
                error
            );


            return reply
                .status(
                    500
                )
                .send({
                    message:
                        "Failed to save game."
                });
        }
    }
);

fastify.put(
    "/api/game/:planetId/:playerId/transition",
    async (
        request,
        reply
    ) => {

        try {

            const {
                planetId,
                playerId
            } =
                request.params as {

                    planetId:
                        string;

                    playerId:
                        string;
                };

            const body =
                request.body as {

                    playerPosition: {

                        bearing:
                            number;

                        elevation:
                            number;
                    };

                    playerHeading:
                        number;

                    currentCellId:
                        number;

                    exploredCells:
                        number[];
                };

            if (
                !body ||
                !body.playerPosition ||
                !Number.isFinite(
                    body.playerPosition.bearing
                ) ||
                !Number.isFinite(
                    body.playerPosition.elevation
                ) ||
                !Number.isFinite(
                    body.playerHeading
                ) ||
                !Number.isInteger(
                    body.currentCellId
                ) ||
                !Array.isArray(
                    body.exploredCells
                )
            ) {

                return reply
                    .status(
                        400
                    )
                    .send({
                        message:
                            "Invalid game transition."
                    });
            }

            const currentCell =
                await cellRepository.findById(
                    planetId,
                    body.currentCellId
                );

            if (
                !currentCell
            ) {

                return reply
                    .status(
                        404
                    )
                    .send({
                        message:
                            "Current cell not found."
                    });
            }

            const playerPosition =
                new WorldPosition(
                    body.playerPosition.bearing,
                    body.playerPosition.elevation
                );

                
            const existingGame =
                await gameRepository.load(
                    planetId,
                    playerId
                );

            if (
                !existingGame
            ) {

                return reply
                    .status(
                        404
                    )
                    .send({
                        message:
                            "Expedition not found."
                    });
            }

            const exploredCells =
                new Uint8Array(
                    body.exploredCells
                );

            const byteIndex =
                Math.floor(
                    body.currentCellId /
                    8
                );

            const bitIndex =
                body.currentCellId %
                    8;

            const currentValue =
                exploredCells[
                    byteIndex
                ];

            if (
                currentValue ===
                    undefined
            ) {

                return reply
                    .status(
                        400
                    )
                    .send({
                        message:
                            "Exploration bitmap does not contain the current cell."
                    });
            }

            const currentCellIsExplored =
                (
                    currentValue &
                    (
                        1 <<
                        bitIndex
                    )
                ) !==
                0;

            if (
                !currentCellIsExplored
            ) {

                return reply
                    .status(
                        400
                    )
                    .send({
                        message:
                            "Current cell is not marked as explored."
                    });
            }

            const game: Game = {

                ...existingGame,

                playerPosition,

                playerHeading:
                    body.playerHeading,

                currentCellId:
                    body.currentCellId,

                exploredCells
            };

            Logger.debug(
                `Persisting carrier heading ` +
                `${game.playerHeading.toFixed(
                    1
                )}° in cell ` +
                `${game.currentCellId}.`
            );

            await gameRepository.saveTransition(
                game
            );

            if (
                Logger.isEnabled(
                    LogLevel.Debug
                )
            ) {

                const positionDistance =
                    playerPosition
                        .angularDistanceTo(
                            currentCell.center
                        );

                Logger.debug(
                    `Persisted transition for player '${playerId}' ` +
                    `to cell '${game.currentCellId}' ` +
                    `at ${positionDistance.toFixed(
                        6
                    )}° from the cell centre.`
                );
            }

            return reply
                .status(
                    204
                )
                .send();
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to persist game transition."
            );

            Logger.error(
                error
            );

            return reply
                .status(
                    500
                )
                .send({
                    message:
                        "Failed to persist game transition."
                });
        }
    }
);

//progress bar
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

fastify.get(
    "/api/planet/:planetId/cell/:cellId/neighborhood",
    async (
        request,
        reply
    ) => {

        try {

            const {
                planetId,
                cellId
            } =
                request.params as {

                    planetId:
                        string;

                    cellId:
                        string;
                };

            const parsedCellId =
                Number(
                    cellId
                );

            if (
                !Number.isInteger(
                    parsedCellId
                )
            ) {

                return reply
                    .status(400)
                    .send({
                        message:
                            "Invalid cell ID."
                    });
            }

            const neighborhood =
                await cellRepository
                    .findNeighborhood(
                        planetId,
                        parsedCellId
                    );

            return serializeForJson(
                neighborhood
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to load cell neighborhood."
            );

            Logger.error(
                error
            );

            return reply
                .status(500)
                .send({
                    message:
                        "Failed to load cell neighborhood."
                });
        }
    }
);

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

        Logger.info(
            "Loading player profile..."
        );

        const profile =
            await playerRepository.load(
                DEFAULT_PLAYER_PROFILE.id
            );

        if (
            profile
        ) {

            PlayerProfileService.current =
                profile;

            Logger.info(
                `Loaded player profile '${profile.id}'.`
            );
        }
        else {

            await playerRepository.save(
                DEFAULT_PLAYER_PROFILE
            );

            PlayerProfileService.current =
                DEFAULT_PLAYER_PROFILE;

            Logger.info(
                `Created player profile '${DEFAULT_PLAYER_PROFILE.id}'.`
            );
        }

        await fastify.register(
            fastifyStatic,
            {
                root:
                    path.join(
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
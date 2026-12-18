// server.ts
// CREATED: 2026-12-02 08:25 NZDT

import "dotenv/config";

import path from "node:path";

import Fastify, {
    type FastifyReply,
    type FastifyRequest
}
from "fastify";

import fastifyStatic
from "@fastify/static";

import {
    PostgresCellRepository,
    PostgresGameRepository,
    PostgresPlanetRepository,
    PostgresPlanetMeshRepository,
    PostgresPlanetViewRepository,
    PostgresPlayerProfileRepository,
    PostgresRegionRepository
}
from "@/infrastructure/postgres/index.js";

import {
    DatabaseFactory
}
from "@/infrastructure/index.js";

import {
    CellIslandSeedingService,
    ExplorationOverlayService,
    PlanetGenerationWorkerService
}
from "@/services/index.js";

import {
    type Cell,
    type Game,
    type PlanetSummary,
    type Region,
    CellNeighborhoodCodec,
    createDefaultCarrierLoadout,
    DEFAULT_PLAYER_PROFILE,
    ExplorationCodec,
    GameCodec,
    Logger,
    LogLevel,
    markCellExplored,
    PlanetSummaryCodec,
    PlanetViewCodec,
    PlayerProfileService,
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

//
// Send a binary codec payload.
//
function sendBinary(
    reply: FastifyReply,
    payload: ArrayBuffer
): FastifyReply {

    return reply
        .type(
            "application/octet-stream"
        )
        .send(
            Buffer.from(
                payload
            )
        );
}


// database

const cellRepository =
    new PostgresCellRepository();

const gameRepository =
    new PostgresGameRepository();

const planetRepository =
    new PostgresPlanetRepository();

const meshRepository =
    new PostgresPlanetMeshRepository();

const planetViewRepository =
    new PostgresPlanetViewRepository();

const playerRepository =
    new PostgresPlayerProfileRepository();

const regionRepository =
    new PostgresRegionRepository();

const progressService =
    new ProgressService();

const explorationOverlayService =
    new ExplorationOverlayService(
        meshRepository
    );

const fastify =
    Fastify({

        logger: false,

        bodyLimit:
            100 * 1024 * 1024
    });


//
// Binary request bodies (GameCodec uploads)
// arrive as a Buffer.
//
fastify.addContentTypeParser(
    "application/octet-stream",
    {
        parseAs:
            "buffer"
    },
    (
        _request,
        body,
        done
    ) => {

        done(
            null,
            body
        );
    }
);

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
                "Saving Planet View"
            );


            await planetViewRepository.save(
                result.planetView
            );

            progress.update(
                45,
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

            //
            // Planet IDs are new on every
            // generate, so this is defensive:
            // it guarantees no geometry cached
            // under this ID outlives the save.
            //
            explorationOverlayService.invalidate(
                result.planet.id
            );

            progress.complete();

            //
            // Planet + regions only (APS1). The
            // client loads the sd5 view from
            // /api/planet/:id/view; the sd8 mesh
            // stays on the server.
            //
            const summary: PlanetSummary = {

                planet:
                    result.planet,

                regions:
                    result.regions
            };

            return sendBinary(
                reply,
                PlanetSummaryCodec.encode(
                    summary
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

            //
            // Planet row and regions only. No
            // cells or sd8 mesh: the strategic
            // view uses /api/planet/:id/view and
            // gameplay loads cell neighbourhoods.
            //
            const [
                planet,
                regions
            ] =
                await Promise.all([

                    planetRepository.load(
                        id
                    ),

                    regionRepository.loadAll(
                        id
                    )
                ]);

            if (
                !planet
            ) {

                return reply
                    .status(404)
                    .send({

                        message:
                            "Planet not found."
                    });
            }

            const payload =
                PlanetSummaryCodec.encode({
                    planet,
                    regions
                });

            Logger.info(
                "Loaded planet",
                {
                    regions:
                        regions.length,

                    bytes:
                        payload.byteLength
                }
            );

            return sendBinary(
                reply,
                payload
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

fastify.get(
    "/api/planet/:id/view",
    async (
        request,
        reply
    ) => {

        try {

            const {
                id
            } =
                request.params as {

                    id:
                        string;
                };


            const planetView =
                await planetViewRepository.load(
                    id
                );


            if (
                !planetView
            ) {

                return reply
                    .status(
                        404
                    )
                    .send({
                        message:
                            "Planet view not found."
                    });
            }


            //
            // Binary payload (APV1).
            // Replaces serializeForJson(planetView).
            //
            const payload =
                PlanetViewCodec.encode(
                    planetView
                );


            return sendBinary(
                reply,
                payload
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to load planet view."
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
                        "Failed to load planet view."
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

            //
            // No expedition yet is a normal state,
            // not an error: 204 keeps the browser
            // console clean.
            //
            if (
                !game
            ) {

                return reply
                    .status(204)
                    .send();
            }

            return sendBinary(
                reply,
                GameCodec.encode(
                    game
                )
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

//
// Cartographic exploration overlay (AEX1):
// discovered sd8 cells plus a fading fringe.
// 204 when the player has no expedition.
//
fastify.get(
    "/api/game/:planetId/:playerId/exploration",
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

            const game =
                await gameRepository.load(
                    planetId,
                    playerId
                );

            if (
                !game
            ) {

                return reply
                    .status(
                        204
                    )
                    .send();
            }

            const overlay =
                await explorationOverlayService.build(
                    game
                );

            return sendBinary(
                reply,
                ExplorationCodec.encode(
                    overlay
                )
            );
        }
        catch (
            error
        ) {

            Logger.error(
                "Failed to build exploration overlay."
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
                        "Failed to build exploration overlay."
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

                    regionId: number;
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

            //
            // Only this Region's cells are needed
            // to choose the start; the bitmap size
            // comes from the planet's cell count.
            //
            const [
                regionCells,
                cellCount
            ] =
                await Promise.all([

                    cellRepository.loadByRegion(
                        planetId,
                        region.id
                    ),

                    cellRepository.count(
                        planetId
                    )
                ]);

            const startingCell =
                getStartingCell(
                    region,
                    regionCells
                );

            const exploredCells =
                new Uint8Array(
                    Math.ceil(
                        cellCount /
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

                carrierLoadout:
                    createDefaultCarrierLoadout(),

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

            return sendBinary(
                reply,
                GameCodec.encode(
                    game
                )
            );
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

//
// Save (PUT) and cell transition (PUT
// …/transition) share one handler.
//
// The body is a GameCodec payload with an
// empty explored bitmap: the server owns the
// bitmap and marks the current cell itself.
// A transition also records game_travel.
//
fastify.put(
    "/api/game/:planetId/:playerId",
    async (
        request,
        reply
    ) =>
        persistPlayerState(
            request,
            reply,
            false
        )
);

fastify.put(
    "/api/game/:planetId/:playerId/transition",
    async (
        request,
        reply
    ) =>
        persistPlayerState(
            request,
            reply,
            true
        )
);


async function persistPlayerState(
    request: FastifyRequest,
    reply: FastifyReply,
    transition: boolean
): Promise<FastifyReply> {

    const action =
        transition
            ? "persist game transition"
            : "save game";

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

        if (
            !Buffer.isBuffer(
                request.body
            )
        ) {

            return reply
                .status(
                    415
                )
                .send({
                    message:
                        "Expected a binary game payload."
                });
        }

        let submitted: Game;

        try {

            const body =
                request.body;

            submitted =
                GameCodec.decode(
                    body.buffer.slice(
                        body.byteOffset,
                        body.byteOffset +
                        body.byteLength
                    ) as ArrayBuffer
                );
        }
        catch (
            error
        ) {

            Logger.debug(
                error
            );

            return reply
                .status(
                    400
                )
                .send({
                    message:
                        "Invalid game payload."
                });
        }

        if (
            submitted.planetId !==
                planetId ||
            submitted.playerId !==
                playerId
        ) {

            return reply
                .status(
                    400
                )
                .send({
                    message:
                        "Game payload does not match the request path."
                });
        }

        const [
            existingGame,
            currentCell
        ] =
            await Promise.all([

                gameRepository.load(
                    planetId,
                    playerId
                ),

                cellRepository.findById(
                    planetId,
                    submitted.currentCellId
                )
                    .catch(
                        () =>
                            null
                    )
            ]);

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

        //
        // Movement check: the carrier may stay
        // in its cell or step into an adjacent
        // one, never jump further. 409 tells
        // the client to reload the game.
        //
        if (
            submitted.currentCellId !==
                existingGame.currentCellId
        ) {

            const adjacent =
                await cellRepository.areNeighbors(
                    planetId,
                    existingGame.currentCellId,
                    submitted.currentCellId
                );

            if (
                !adjacent
            ) {

                Logger.info(
                    `Rejected ${action}: cell ` +
                    `${existingGame.currentCellId} -> ` +
                    `${submitted.currentCellId} is not adjacent.`
                );

                return reply
                    .status(
                        409
                    )
                    .send({
                        message:
                            "New cell is not adjacent to the current cell."
                    });
            }
        }

        const game: Game = {

            ...existingGame,

            playerPosition:
                submitted.playerPosition,

            playerHeading:
                submitted.playerHeading,

            currentCellId:
                submitted.currentCellId,

            carrierLoadout:
                submitted.carrierLoadout,

        };

        //
        // Server-side exploration. Throws if
        // the cell is outside the bitmap.
        //
        try {

            markCellExplored(
                game,
                game.currentCellId
            );
        }
        catch (
            error
        ) {

            Logger.debug(
                error
            );

            return reply
                .status(
                    400
                )
                .send({
                    message:
                        "Exploration bitmap does not contain the current cell."
                });
        }

        Logger.debug(
            `${transition ? "Persisting" : "Saving"} carrier heading ` +
            `${game.playerHeading.toFixed(
                1
            )}° in cell ` +
            `${game.currentCellId}.`
        );

        if (
            transition
        ) {

            await gameRepository.saveTransition(
                game
            );


            //
            // Phase 9: Seed islands after a
            // successful cell transition.
            //
            // Generation is independent of
            // planet generation and movement
            // persistence.
            //
            try {

                const islandSeedingService =
                    new CellIslandSeedingService();


                await islandSeedingService.seedNeighborhood(
                    planetId,
                    game.currentCellId
                );
            }
            catch (
                error
            ) {

                //
                // Movement has already been
                // persisted. Island generation
                // failure must not invalidate
                // the player's movement.
                //
                Logger.info(
                    `Island seeding failed for ` +
                    `planet ${planetId}, ` +
                    `cell ${game.currentCellId}.`
                );

                Logger.debug(
                    error
                );
            }
        }
        else {

            await gameRepository.save(
                game
            );
        }

        if (
            Logger.isEnabled(
                LogLevel.Debug
            )
        ) {

            Logger.debug(
                `${transition ? "Persisted transition" : "Saved expedition"} ` +
                `for player '${playerId}' on planet '${planetId}' ` +
                `in cell '${game.currentCellId}', ` +
                `${game.playerPosition
                    .angularDistanceTo(
                        currentCell.center
                    )
                    .toFixed(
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
            `Failed to ${action}.`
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
                    `Failed to ${action}.`
            });
    }
}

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

            return sendBinary(
                reply,
                CellNeighborhoodCodec.encode(
                    neighborhood
                )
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
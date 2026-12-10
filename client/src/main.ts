// main.ts
// CREATED: 2026-12-02 07:51 NZDT

// modules
import * as BABYLON
from "@babylonjs/core";


// shared
import {
    type CarrierState,
    type Cell,
    type CellNeighborhood,
    type ExplorationOverlay,
    type Game,
    type Planet,
    type PlanetSummary,
    type PlanetView,
    type PlanetViewState,
    type PlayerProfile,
    type Region,
    CellNeighborhoodCodec,
    ExplorationCodec,
    GameCodec,
    LocalizationService,
    Logger,
    LogLevel,
    markCellExplored,
    PlanetSummaryCodec,
    PlanetViewCodec,
    Text
}
from "@archipeligo/shared";


Logger.setLevel(
    LogLevel.Debug
);


// local
import {
    type RenderMode,
    GameplayRenderer,
    getRenderModes,
    isRenderMode,
    PlanetRenderer
}
from "@/renderers/index.js";

import {
    type StrategicPlanet,
    findRegionAt
}
from "@/types/index.js";

import {
    createScene,
    hideScenePanels
}
from "@/scenes/index.js";

import {
    CarrierInputService,
    CarrierMovementService,
    CellLocationService,
    ProgressClientService,
    ProgressTrackingService
}
from "@/services/index.js";

import {
    CarrierRefitPanel,
    GameplayHud,
    PersistenceIndicator,
    PlanetSelectionPanel,
    RegionPanel
}
from "@/ui/index.js";

import {
    Theme
}
from "@/styles/index.js";


Theme.initialize();

let gameplayPersistenceInProgress =
    false;
const planetViewState:
    PlanetViewState = {

        camera:
            null,

        planetRotation: {

            x: 0,

            y: 0,

            z: 0
        },

        selectedRegion:
            null,

        activeGame:
            null
    };


//
// Start
//

const canvasElement =
    document.getElementById(
        "renderCanvas"
    );

if (
    !(
        canvasElement instanceof
        HTMLCanvasElement
    )
) {

    throw new Error(
        "Render canvas was not found."
    );
}

const canvas:
    HTMLCanvasElement =
        canvasElement;


const engine =
    new BABYLON.Engine(
        canvas,
        true
    );


let scene:
    BABYLON.Scene | undefined;

let currentPlanet:
    StrategicPlanet | null =
        null;

let currentProfile:
    PlayerProfile | null =
        null;

let gameplayUpdateEnabled =
    false;

let carrierState:
    CarrierState | null =
        null;

let cellNeighborhood:
    CellNeighborhood | null =
        null;

let cellTransitionInProgress =
    false;

let planetGenerationTracking:
    ProgressTrackingService | null =
        null;

let planetSelectionPanelInitialized =
    false;

let expeditionStartInProgress =
    false;

function getRenderMode():
    RenderMode {

    const value =
        PlanetSelectionPanel
            .getSelectedRenderMode();

    if (
        !isRenderMode(
            value
        )
    ) {

        throw new Error(
            `Invalid render mode: ${value}`
        );
    }

    return value;
}


function rebuildScene():
    void {

    if (
        !currentPlanet
    ) {

        return;
    }

    const camera =
        scene?.getCameraByName(
            "camera"
        );

    if (
        camera instanceof
        BABYLON.ArcRotateCamera
    ) {

        planetViewState.camera = {

            alpha:
                camera.alpha,

            beta:
                camera.beta,

            radius:
                camera.radius
        };
    }

    const planet =
        scene?.getMeshByName(
            "planet"
        );

    if (
        planet
    ) {

        planetViewState.planetRotation = {

            x:
                planet.rotation.x,

            y:
                planet.rotation.y,

            z:
                planet.rotation.z
        };
    }

    scene?.dispose();

    scene =
        createScene(
            engine,
            canvas,
            currentPlanet,
            getRenderMode(),
            planetViewState,
            {

                onRegionSelected:
                    (
                        region: Region
                    ) => {

                        planetViewState.selectedRegion =
                            region;
                    },

                onStartExpedition:
                    (
                        region: Region
                    ) => {

                        void startExpedition(
                            region
                        )
                        .catch(
                            (
                                error: unknown
                            ) => {

                                Logger.error(
                                    "Failed to start expedition."
                                );

                                console.error(
                                    error
                                );

                                PlanetSelectionPanel.showError(
                                    Text.get(
                                        Text.error.expeditionStartFailed
                                    )
                                );
                            }
                        );
                    },

                onContinueExpedition:
                    () => {

                        void continueExpedition()
                            .catch(
                                (
                                    error: unknown
                                ) => {

                                    Logger.error(
                                        "Failed to continue expedition."
                                    );

                                    console.error(
                                        error
                                    );

                                    PlanetSelectionPanel.showError(
                                        Text.get(
                                            Text.error.expeditionContinueFailed
                                        )
                                    );
                                }
                            );
                    }
            }
        );
}


async function initialize():
    Promise<void> {

    currentProfile =
        await loadProfile();

    LocalizationService.setLanguage(
        currentProfile.language
    );

    document.title =
        Text.get(
            Text.application.title
        );

    PlanetSelectionPanel.initialize();

    PersistenceIndicator.initialize();

    GameplayHud.initialize();

    GameplayHud.onSave(
        () => {

            void saveGameplay()
                .catch(
                    (
                        error: unknown
                    ) => {

                        Logger.error(
                            "Failed to save gameplay."
                        );

                        console.error(
                            error
                        );
                    }
                );
        }
    );

    GameplayHud.onRefit(
        () => {

            Logger.info(
                "Opening carrier refit."
            );

            const configurator =
                GameplayRenderer.getConfigurator();

            if (
                !configurator
            ) {

                Logger.error(
                    "Carrier configurator unavailable."
                );

                return;
            }

            CarrierRefitPanel.show(
                configurator,
            );

        }
    );

    GameplayHud.onLeave(
        () => {

            void leaveGameplay()
                .catch(
                    (
                        error: unknown
                    ) => {

                        Logger.error(
                            "Failed to leave gameplay."
                        );

                        console.error(
                            error
                        );

                        GameplayHud.setActionsEnabled(
                            true
                        );
                    }
                );
        }
    );

    CarrierRefitPanel.initialize();

    CarrierRefitPanel.onCommit(
        (
            loadout,
        ) => {

            const game =
                planetViewState.activeGame;

            if (
                !game
            ) {

                return;

            }

            game.carrierLoadout =
                loadout;

            Logger.info(
                "Carrier loadout committed.",
            );

        }
    );

    planetSelectionPanelInitialized =
        true;

    const planetGenerationProgress =
        new ProgressClientService();

    planetGenerationTracking =
        new ProgressTrackingService(
            planetGenerationProgress,
            PlanetSelectionPanel
                .getProgressWidget()
        );

    PlanetSelectionPanel.onGeneratePlanet(
        () => {

            void generatePlanet();
        }
    );

    PlanetSelectionPanel.onLoadPlanet(
        () => {

            void loadPlanet();
        }
    );

    PlanetSelectionPanel.onRenderModeChanged(
        () => {

            if (
                !currentPlanet
            ) {

                return;
            }

            rebuildScene();
        }
    );

    Logger.info(
        `Loaded profile: ${currentProfile.displayName}`
    );

    await refreshPlanetList();
}


async function refreshPlanetList():
    Promise<void> {

    const response =
        await fetch(
            "/api/planets"
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    const planets:
        Planet[] =
            await response.json();

    PlanetSelectionPanel.setPlanets(
        planets
    );
}


async function generatePlanet():
    Promise<void> {

    try {
        GameplayHud.hide();

        if (
            !planetGenerationTracking
        ) {

            throw new Error(
                "Planet generation tracking has not been initialized."
            );
        }

        planetGenerationTracking.start(
            "planet-generation"
        );

        PlanetSelectionPanel.showMessage(
            Text.get(
                Text.message.generatingPlanet
            )
        );

        const response =
            await fetch(
                "/api/planet"
            );

        if (
            !response.ok
        ) {

            throw new Error(
                `HTTP ${response.status}`
            );
        }

        //
        // Planet + regions (APS1). The sd5 view
        // comes from its own binary endpoint.
        //
        const result =
            PlanetSummaryCodec.decode(
                await response.arrayBuffer()
            );

        const view =
            await loadPlanetView(
                result.planet.id
            );

        currentPlanet = {
            planet:
                result.planet,

            regions:
                result.regions,

            view
        };

        planetViewState.activeGame =
            null;

        planetViewState.selectedRegion =
            null;

        PlanetRenderer.setExplorationOverlay(
            null
        );

        populateRenderModes(
            planetViewState.activeGame
        );

        rebuildScene();

        await refreshPlanetList();

        PlanetSelectionPanel.clearStatus();
    }
    catch (
        error: unknown
    ) {

        Logger.error(
            "Planet generation failed."
        );

        console.error(
            error
        );

        PlanetSelectionPanel.showError(
            Text.get(
                Text.error.generationFailed
            )
        );
    }
}


async function loadPlanet():
    Promise<void> {

    try {

        GameplayHud.hide();
        
        const planetId =
            PlanetSelectionPanel
                .getSelectedPlanetId();

        if (
            !planetId
        ) {

            PlanetSelectionPanel.showError(
                Text.get(
                    Text.error.noPlanetSelected
                )
            );

            return;
        }

        if (
            !currentProfile
        ) {

            PlanetSelectionPanel.showError(
                Text.get(
                    Text.error.noPlayerProfile
                )
            );

            return;
        }

        PlanetSelectionPanel.showMessage(
            Text.get(
                Text.message.loadingPlanet
            )
        );

        //
        // Planet summary, sd5 view and the
        // player's expedition load in parallel.
        //

        const [
            summary,
            view,
            game,
            exploration
        ] =
            await Promise.all([
                loadPlanetSummary(
                    planetId
                ),

                loadPlanetView(
                    planetId
                ),

                loadGame(
                    planetId,
                    currentProfile.id
                ),

                //
                // A failed overlay should not stop
                // the planet loading.
                //
                loadExplorationOverlay(
                    planetId,
                    currentProfile.id
                )
                    .catch(
                        (
                            error: unknown
                        ) => {

                            Logger.error(
                                "Failed to load exploration overlay."
                            );

                            console.error(
                                error
                            );

                            return null;
                        }
                    )
            ]);

        currentPlanet = {
            planet:
                summary.planet,

            regions:
                summary.regions,

            view
        };

        planetViewState.activeGame =
            game;

        PlanetRenderer.setExplorationOverlay(
            exploration
        );

        if (
            game
        ) {

            Logger.info(
                `Loaded expedition for planet ${planetId}`
            );

            //
            // Approximate: nearest sd5 vertex.
            // The authoritative sd8 region is
            // resolved when gameplay loads the
            // cell neighbourhood.
            //

            const currentRegion =
                findRegionAt(
                    currentPlanet,
                    game.playerPosition
                );

            if (
                currentRegion === undefined
            ) {

                throw new Error(
                    `No region found at player position ` +
                    `(${game.playerPosition.bearing}, ` +
                    `${game.playerPosition.elevation}).`
                );
            }

            Logger.info(
                `Current region: ${currentRegion.name}`
            );
        }
        else {

            Logger.info(
                "No expedition found."
            );
        }

        populateRenderModes(
            game
        );

        rebuildScene();

        PlanetSelectionPanel.clearStatus();
    }
    catch (
        error: unknown
    ) {

        Logger.error(
            "Planet loading failed."
        );

        console.error(
            error
        );

        PlanetSelectionPanel.showError(
            Text.get(
                Text.error.loadFailed
            )
        );
    }
}

//
// Planet metadata and regions, binary (APS1).
//


async function loadPlanetSummary(
    planetId: string
): Promise<PlanetSummary> {

    const response =
        await fetch(
            `/api/planet/${planetId}`
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    const buffer =
        await response.arrayBuffer();

    const summary =
        PlanetSummaryCodec.decode(
            buffer
        );

    Logger.debug(
        `Loaded planet summary ${planetId}: ` +
        `${summary.regions.length} regions, ` +
        `${buffer.byteLength} bytes.`
    );

    return summary;
}


//
// sd5 strategic geometry, binary (APV1).
//

async function loadPlanetView(
    planetId: string
): Promise<PlanetView> {

    const response =
        await fetch(
            `/api/planet/${planetId}/view`
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    const buffer =
        await response.arrayBuffer();

    const view =
        PlanetViewCodec.decode(
            planetId,
            buffer
        );

    Logger.debug(
        `Loaded planet view ${planetId}: ` +
        `${view.vertexRegionIds.length} vertices, ` +
        `${view.indices.length / 3} triangles, ` +
        `${buffer.byteLength} bytes.`
    );

    return view;
}
//
// Cartographic exploration overlay, binary
// (AEX1). null when there is no expedition.
//

async function loadExplorationOverlay(
    planetId: string,
    playerId: string
): Promise<ExplorationOverlay | null> {

    const response =
        await fetch(
            `/api/game/${planetId}/${playerId}/exploration`
        );

    if (
        response.status ===
            204
    ) {

        return null;
    }

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    const buffer =
        await response.arrayBuffer();

    const overlay =
        ExplorationCodec.decode(
            buffer
        );

    Logger.debug(
        `Loaded exploration overlay ${planetId}: ` +
        `${overlay.explored.length} vertices, ` +
        `${overlay.indices.length / 3} triangles, ` +
        `${buffer.byteLength} bytes.`
    );

    return overlay;
}


//
// Reload the overlay for the active game.
// Errors are logged, not thrown: the globe
// still renders without it.
//

async function refreshExplorationOverlay():
    Promise<void> {

    const game =
        planetViewState.activeGame;

    if (
        !game
    ) {

        PlanetRenderer.setExplorationOverlay(
            null
        );

        return;
    }

    try {

        PlanetRenderer.setExplorationOverlay(
            await loadExplorationOverlay(
                game.planetId,
                game.playerId
            )
        );
    }
    catch (
        error: unknown
    ) {

        Logger.error(
            "Failed to load exploration overlay."
        );

        console.error(
            error
        );

        PlanetRenderer.setExplorationOverlay(
            null
        );
    }
}


async function loadCellNeighborhood(
    planetId: string,
    cellId: number
): Promise<CellNeighborhood> {

    const response =
        await fetch(
            `/api/planet/${planetId}/cell/${cellId}/neighborhood`
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    return CellNeighborhoodCodec.decode(
        await response.arrayBuffer()
    );
}

//
// Upload position, heading and current cell
// (GameCodec, ~90 bytes). The explored
// bitmap is not sent: the server marks the
// current cell itself, mirroring the
// client's markCellExplored().
//
async function uploadGameState(
    game: Game,
    path: string
): Promise<void> {

    const response =
        await fetch(
            path,
            {
                method:
                    "PUT",

                headers: {
                    "Content-Type":
                        GameCodec.ContentType
                },

                body:
                    GameCodec.encode({

                        ...game,

                        exploredCells:
                            new Uint8Array(
                                0
                            )
                    })
            }
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }
}


async function persistGameplayState(
    game: Game
): Promise<void> {

    await uploadGameState(
        game,
        `/api/game/${game.planetId}/${game.playerId}`
    );
}

async function saveGameplay():
    Promise<void> {

    if (
        gameplayPersistenceInProgress
    ) {

        return;
    }

    const game =
        planetViewState.activeGame;

    if (
        !game ||
        !carrierState
    ) {

        throw new Error(
            "No active gameplay state to save."
        );
    }

    if (
        cellTransitionInProgress
    ) {

        Logger.info(
            "Cannot save while a cell transition is in progress."
        );

        return;
    }


    gameplayPersistenceInProgress =
        true;

    GameplayHud.setActionsEnabled(
        false
    );


    try {

        game.playerPosition =
            carrierState.position;

        game.playerHeading =
            carrierState.heading;


        await persistGameplayState(
            game
        );


        PersistenceIndicator.flash();


        Logger.info(
            `Saved expedition in cell ${game.currentCellId} ` +
            `at heading ${game.playerHeading.toFixed(
                1
            )}°.`
        );
    }
    finally {

        gameplayPersistenceInProgress =
            false;

        GameplayHud.setActionsEnabled(
            true
        );
    }
}

async function persistCellTransition(
    game: Game
): Promise<void> {

    await uploadGameState(
        game,
        `/api/game/${game.planetId}/${game.playerId}/transition`
    );
}

async function completeCellTransition(
    game: Game
): Promise<void> {

    try {

        await persistCellTransition(
            game
        );

        PersistenceIndicator.flash();

        Logger.info(
            `Persisted transition to cell ${game.currentCellId}.`
        );

        const neighborhood =
            await loadCellNeighborhood(
                game.planetId,
                game.currentCellId
            );

        if (
            neighborhood.current.id !==
                game.currentCellId
        ) {

            throw new Error(
                `Loaded cell neighborhood '${neighborhood.current.id}' ` +
                `does not match game current cell '${game.currentCellId}'.`
            );
        }

        const previousNeighborhood =
            cellNeighborhood;

        if (
            Logger.isEnabled(
                LogLevel.Debug
            ) &&
            previousNeighborhood &&
            carrierState &&
            currentPlanet
        ) {

            const previousOffset =
                carrierState.position
                    .localOffsetFrom(
                        previousNeighborhood
                            .current
                            .center,
                        currentPlanet
                            .planet
                            .radiusKm
                    );

            const newOffset =
                carrierState.position
                    .localOffsetFrom(
                        neighborhood
                            .current
                            .center,
                        currentPlanet
                            .planet
                            .radiusKm
                    );

            Logger.debug(
                `Render origin rebased: ` +
                `cell ${previousNeighborhood.current.id} -> ` +
                `cell ${neighborhood.current.id}.`
            );

            Logger.debug(
                `Carrier render position rebased: ` +
                `(${previousOffset.eastMeters.toFixed(
                    1
                )}, ` +
                `${previousOffset.northMeters.toFixed(
                    1
                )}) m -> ` +
                `(${newOffset.eastMeters.toFixed(
                    1
                )}, ` +
                `${newOffset.northMeters.toFixed(
                    1
                )}) m.`
            );
        }

        cellNeighborhood =
            neighborhood;

        if (
            previousNeighborhood &&
            previousNeighborhood.current.regionId !==
                neighborhood.current.regionId &&
            currentPlanet
        ) {

            const region =
                currentPlanet.regions.find(
                    (
                        region: Region
                    ) =>
                        region.id ===
                        neighborhood.current.regionId
                );

            if (
                !region
            ) {

                throw new Error(
                    `Region '${neighborhood.current.regionId}' not found.`
                );
            }

            GameplayRenderer.setOceanRegion(
                region
            );
        }

        if (
            carrierState &&
            currentPlanet
        ) {

            GameplayRenderer.updateCarrier(
                carrierState,
                neighborhood.current.center,
                currentPlanet.planet.radiusKm,
                0
            );

            GameplayRenderer.rebaseRenderOrigin(
                neighborhood.current.center,
                currentPlanet.planet.radiusKm
            );
        }

        gameplayUpdateEnabled =
            true;

        Logger.info(
            `Loaded neighborhood for cell ${game.currentCellId}.`
        );
    }
    catch (
        error: unknown
    ) {

        gameplayUpdateEnabled =
            false;

        Logger.error(
            "Failed to complete cell transition."
        );

        console.error(
            error
        );
    }
    finally {

        cellTransitionInProgress =
            false;
    }
}

async function enterGameplay(
    game: Game
): Promise<void> {

    gameplayUpdateEnabled =
        false;

    cellTransitionInProgress =
        false;

    if (
        !scene
    ) {

        throw new Error(
            "No active scene."
        );
    }

    if (
        !currentPlanet
    ) {

        throw new Error(
            "No active planet."
        );
    }

    carrierState = {
        position:
            game.playerPosition,

        heading:
            game.playerHeading,

        speedKmH:
            0,

        lateralSpeedKmH:
            0
    };

    Logger.debug(
        `Loaded carrier heading ` +
        `${carrierState.heading.toFixed(
            1
        )}° in cell ` +
        `${game.currentCellId}.`
    );

    const neighborhood =
        await loadCellNeighborhood(
            game.planetId,
            game.currentCellId
        );

    cellNeighborhood =
        neighborhood;

    if (
        neighborhood.current.id !==
            game.currentCellId
    ) {

        throw new Error(
            `Loaded cell neighborhood '${neighborhood.current.id}' ` +
            `does not match game current cell '${game.currentCellId}'.`
        );
    }

    if (
        Logger.isEnabled(
            LogLevel.Debug
        )
    ) {

        const offset =
            game.playerPosition
                .localOffsetFrom(
                    neighborhood.current.center,
                    currentPlanet.planet.radiusKm
                );

        Logger.debug(
            `Gameplay start render position: ` +
            `cell=${neighborhood.current.id}, ` +
            `east=${offset.eastMeters.toFixed(
                1
            )} m, ` +
            `north=${offset.northMeters.toFixed(
                1
            )} m.`
        );
    }

    Logger.info(
        `Starting cell diagnostic: ` +
        `cell=${neighborhood.current.id}, ` +
        `position=(${game.playerPosition.bearing}, ` +
        `${game.playerPosition.elevation}), ` +
        `cellCenter=(${neighborhood.current.center.bearing}, ` +
        `${neighborhood.current.center.elevation}), ` +
        `distance=${game.playerPosition.angularDistanceTo(
            neighborhood.current.center
        )} degrees`
    );

    const currentRegion =
        currentPlanet.regions.find(
            (
                region: Region
            ) =>
                region.id ===
                neighborhood.current.regionId
        );

    if (
        !currentRegion
    ) {

        throw new Error(
            `Current region '${neighborhood.current.regionId}' not found.`
        );
    }

    CarrierInputService.initialize();

    PlanetSelectionPanel.hide();

    hideScenePanels();

    GameplayRenderer.render(
        scene,
        carrierState,
        neighborhood.current.center,
        currentPlanet.planet.radiusKm,
        currentRegion,
        game
    );

    GameplayHud.update(
        carrierState
    );

    GameplayHud.show();

    gameplayUpdateEnabled =
        true;
}


function updateGameplay(
    deltaMilliseconds: number
): void {

    if (
        !gameplayUpdateEnabled ||
        !carrierState ||
        !currentPlanet ||
        !cellNeighborhood ||
        cellTransitionInProgress
    ) {

        return;
    }

    try {

        const deltaSeconds =
            deltaMilliseconds /
            1000;

        carrierState =
            CarrierMovementService.update(
                carrierState,
                CarrierInputService.current,
                deltaSeconds,
                currentPlanet.planet.radiusKm
            );
    

        const game =
            planetViewState.activeGame;

        if (
            !game
        ) {

            return;
        }

        GameplayHud.update(
            carrierState
        );

        const currentCell =
            cellNeighborhood.current;

        if (
            currentCell.id !==
                game.currentCellId
        ) {

            throw new Error(
                `Cell neighborhood mismatch. ` +
                `Game current cell is '${game.currentCellId}' ` +
                `but loaded neighborhood is '${currentCell.id}'.`
            );
        }


        //
        // Temporary gameplay telemetry.
        //

        const currentCellDistanceDegrees =
            carrierState.position
                .angularDistanceTo(
                    currentCell.center
                );

        let closestNeighbor:
            Cell | null =
                null;

        let closestNeighborDistanceDegrees =
            Number.POSITIVE_INFINITY;

        for (
            const adjacentCell
            of cellNeighborhood.adjacent
        ) {

            const distanceDegrees =
                carrierState.position
                    .angularDistanceTo(
                        adjacentCell.center
                    );

            if (
                distanceDegrees <
                    closestNeighborDistanceDegrees
            ) {

                closestNeighbor =
                    adjacentCell;

                closestNeighborDistanceDegrees =
                    distanceDegrees;
            }
        }

        const closestNeighborDistanceKm =
            closestNeighbor

                ? closestNeighborDistanceDegrees *
                    Math.PI /
                    180 *
                    currentPlanet.planet.radiusKm

                : 0;


        //
        // Determine whether the carrier has
        // crossed into an adjacent cell.
        //

        const locatedCell =
            CellLocationService.find(
                carrierState.position,
                currentCell,
                cellNeighborhood.adjacent
            );


        //
        // Render against the current cell origin.
        //

        GameplayRenderer.updateCarrier(
            carrierState,
            currentCell.center,
            currentPlanet.planet.radiusKm,
            deltaMilliseconds
        );


        //
        // Temporary document-title telemetry.
        //

        document.title =
            `${Math.round(
                carrierState.speedKmH
            )} km/h | ` +
            `${carrierState.heading.toFixed(
                1
            )}° | ` +
            `Cell ${game.currentCellId} ` +
            `${currentCellDistanceDegrees.toFixed(
                5
            )}° | ` +
            (
                closestNeighbor

                    ? `Near ${closestNeighbor.id} ` +
                        `${closestNeighborDistanceDegrees.toFixed(
                            5
                        )}° ` +
                        `(${closestNeighborDistanceKm.toFixed(
                            1
                        )} km)`

                    : "No adjacent cell"
            );


        //
        // No cell transition.
        //

        if (
            locatedCell.id ===
                currentCell.id
        ) {

            return;
        }


        //
        // Cell transition.
        //

        Logger.info(
            `Cell transition: ` +
            `heading=${carrierState.heading.toFixed(
                1
            )}°, ` +
            `from=(${currentCell.center.bearing.toFixed(
                5
            )}, ` +
            `${currentCell.center.elevation.toFixed(
                5
            )}), ` +
            `to=(${locatedCell.center.bearing.toFixed(
                5
            )}, ` +
            `${locatedCell.center.elevation.toFixed(
                5
            )}).`
        );

        game.playerPosition =
            carrierState.position;

        game.playerHeading =
            carrierState.heading;

        game.currentCellId =
            locatedCell.id;

        markCellExplored(
            game,
            locatedCell.id
        );


        //
        // Pause gameplay while the transition
        // is persisted and the new local
        // neighborhood is loaded.
        //

        cellTransitionInProgress =
            true;

        gameplayUpdateEnabled =
            false;

        void completeCellTransition(
            game
        );
    }
    catch (
        error: unknown
    ) {

        gameplayUpdateEnabled =
            false;

        cellTransitionInProgress =
            false;

        Logger.error(
            "Gameplay update failed. Gameplay updates are now disabled."
        );

        console.error(
            error
        );
    }
}

async function leaveGameplay():
    Promise<void> {

    if (
        gameplayPersistenceInProgress
    ) {

        return;
    }

    if (
        cellTransitionInProgress
    ) {

        Logger.info(
            "Cannot leave gameplay while a cell transition is in progress."
        );

        return;
    }


    gameplayUpdateEnabled =
        false;


    try {

        await saveGameplay();
    }
    catch (
        error: unknown
    ) {

        gameplayUpdateEnabled =
            true;

        throw error;
    }


    CarrierInputService.dispose();

    cellTransitionInProgress =
        false;

    carrierState =
        null;

    cellNeighborhood =
        null;


    GameplayHud.hide();


    document.title =
        Text.get(
            Text.application.title
        );


    //
    // Exploration changed during gameplay.
    //
    await refreshExplorationOverlay();

    rebuildScene();

    PlanetSelectionPanel.show();


    Logger.info(
        "Left gameplay."
    );
}

async function startExpedition(
    region: Region
): Promise<void> {

    if (
        expeditionStartInProgress
    ) {

        return;
    }

    if (
        !currentPlanet ||
        !currentProfile
    ) {

        throw new Error(
            "Cannot start expedition."
        );
    }

    expeditionStartInProgress =
        true;

    RegionPanel.setExpeditionButtonEnabled(
        false
    );

    try {

        const game =
            await createGame(
                currentPlanet.planet.id,
                currentProfile.id,
                region.id
            );

        Logger.info(
            `Created expedition for ${region.id}`
        );

        planetViewState.activeGame =
            game;

        await enterGameplay(
            game
        );

        PersistenceIndicator.flash();
    }
    finally {

        expeditionStartInProgress =
            false;

        RegionPanel.setExpeditionButtonEnabled(
            true
        );
    }
}


async function continueExpedition():
    Promise<void> {

    if (
        !currentPlanet ||
        !currentProfile
    ) {

        throw new Error(
            "Cannot continue expedition."
        );
    }

    const game =
        await loadGame(
            currentPlanet.planet.id,
            currentProfile.id
        );

    if (
        !game
    ) {

        throw new Error(
            "Expedition not found."
        );
    }

    planetViewState.activeGame =
        game;

    await enterGameplay(
        game
    );
}


async function createGame(
    planetId: string,
    playerId: string,
    regionId: number
): Promise<Game> {

    const response =
        await fetch(
            `/api/game/${planetId}/${playerId}`,
            {

                method:
                    "POST",

                headers: {

                    "Content-Type":
                        "application/json"
                },

                body:
                    JSON.stringify(
                        {
                            regionId
                        }
                    )
            }
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    return GameCodec.decode(
        await response.arrayBuffer()
    );
}

/*
async function restartGame(
    planetId: string,
    playerId: string
): Promise<Game> {

    const response =
        await fetch(
            `/api/game/${planetId}/${playerId}`,
            {
                method:
                    "PUT"
            }
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    return GameCodec.decode(
        await response.arrayBuffer()
    );
}
*/

async function loadGame(
    planetId: string,
    playerId: string
): Promise<Game | null> {

    const response =
        await fetch(
            `/api/game/${planetId}/${playerId}`
        );

    //
    // 204: no expedition on this planet yet.
    // 404 kept for older servers.
    //
    if (
        response.status ===
            204 ||
        response.status ===
            404
    ) {

        return null;
    }

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    return GameCodec.decode(
        await response.arrayBuffer()
    );

}


async function loadProfile():
    Promise<PlayerProfile> {

    const response =
        await fetch(
            "/api/profile"
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    return (
        await response.json()
    ) as PlayerProfile;
}


function populateRenderModes(
    game: Game | null
): void {

    PlanetSelectionPanel.setRenderModes(
        getRenderModes(
            game !== null
        )
    );
}

engine.runRenderLoop(
    () => {

        const deltaMilliseconds =
            engine.getDeltaTime();

        updateGameplay(
            deltaMilliseconds
        );

        scene?.render();
    }
);

window.addEventListener(
    "resize",
    () => {

        engine.resize();
    }
);

void initialize()
    .catch(
        (
            error: unknown
        ) => {

            Logger.error(
                "Startup failed."
            );

            console.error(
                error
            );

            if (
                planetSelectionPanelInitialized
            ) {

                PlanetSelectionPanel.showError(
                    Text.get(
                        Text.error.startupFailed
                    )
                );
            }
        }
    );
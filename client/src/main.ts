// modules
import * as BABYLON
from "@babylonjs/core";


// shared
import type {
    CarrierState,
    Cell,
    CellNeighborhood,
    Game,
    Planet,
    PlanetGenerationResult,
    PlanetViewState,
    PlayerProfile,
    Region
}
from "@archipeligo/shared";

import {
    LocalizationService,
    Logger,
    LogLevel,
    markCellExplored,
    Text,
    WorldPosition
}
from "@archipeligo/shared";


Logger.setLevel(
    LogLevel.Debug
);


// local
import type {
    RenderMode
}
from "@/renderers/index.js";

import {
    GameplayRenderer,
    getRenderModes,
    isRenderMode
}
from "@/renderers/index.js";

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
    PlanetGenerationResult | null =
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

        const planet:
            PlanetGenerationResult =
                await response.json();

        currentPlanet =
            planet;

        planetViewState.activeGame =
            null;

        planetViewState.selectedRegion =
            null;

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

        const result:
            PlanetGenerationResult =
                await response.json();

        currentPlanet =
            result;

        planetViewState.activeGame =
            await loadGame(
                planetId,
                currentProfile.id
            );

        const game =
            planetViewState.activeGame;

        if (
            game
        ) {

            Logger.info(
                `Loaded expedition for planet ${planetId}`
            );

            const currentCell =
                currentPlanet.mesh.cells[
                    game.currentCellId
                ];

            if (
                !currentCell
            ) {

                throw new Error(
                    `Current cell '${game.currentCellId}' not found.`
                );
            }

            const currentRegion =
                currentPlanet.regions.find(
                    (
                        region: Region
                    ) =>
                        region.id ===
                        currentCell.regionId
                );

            if (
                !currentRegion
            ) {

                throw new Error(
                    `Current region '${currentCell.regionId}' not found.`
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

    const neighborhood =
        await response.json() as
            CellNeighborhood;

    neighborhood.current.center =
        new WorldPosition(
            neighborhood.current.center.bearing,
            neighborhood.current.center.elevation
        );

    neighborhood.adjacent =
        neighborhood.adjacent.map(
            (
                cell: Cell
            ) => ({

                ...cell,

                center:
                    new WorldPosition(
                        cell.center.bearing,
                        cell.center.elevation
                    )
            })
        );

    return neighborhood;
}

async function persistGameplayState(
    game: Game
): Promise<void> {

    const response =
        await fetch(
            `/api/game/${game.planetId}/${game.playerId}`,
            {
                method:
                    "PUT",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body:
                    JSON.stringify({
                        playerPosition: {
                            bearing:
                                game.playerPosition.bearing,

                            elevation:
                                game.playerPosition.elevation
                        },

                        playerHeading:
                            game.playerHeading,

                        currentCellId:
                            game.currentCellId,

                        exploredCells:
                            Array.from(
                                game.exploredCells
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

    const response =
        await fetch(
            `/api/game/${game.planetId}/${game.playerId}/transition`,
            {
                method:
                    "PUT",

                headers: {

                    "Content-Type":
                        "application/json"
                },

                body:
                    JSON.stringify({

                        playerPosition: {

                            bearing:
                                game.playerPosition
                                    .bearing,

                            elevation:
                                game.playerPosition
                                    .elevation
                        },

                        playerHeading:
                            game.playerHeading,

                        currentCellId:
                            game.currentCellId,

                        exploredCells:
                            Array.from(
                                game.exploredCells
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
        currentRegion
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


function parseGame(
    game: Game
): Game {

    game.playerPosition =
        new WorldPosition(
            game.playerPosition.bearing,
            game.playerPosition.elevation
        );

    const exploredCells =
        game.exploredCells as unknown;

    if (
        exploredCells instanceof
        Uint8Array
    ) {

        return game;
    }

    if (
        Array.isArray(
            exploredCells
        )
    ) {

        game.exploredCells =
            new Uint8Array(
                exploredCells
            );

        return game;
    }

    if (
        typeof exploredCells ===
            "object" &&
        exploredCells !==
            null
    ) {

        game.exploredCells =
            new Uint8Array(
                Object.values(
                    exploredCells
                ) as number[]
            );

        return game;
    }

    throw new Error(
        "Invalid exploredCells representation."
    );
}


async function createGame(
    planetId: string,
    playerId: string,
    regionId: string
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

    const game:
        Game =
            await response.json();

    return parseGame(
        game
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

    const game:
        Game =
            await response.json();

    return parseGame(
        game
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

    if (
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

    const game:
        Game =
            await response.json();

    return parseGame(
        game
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
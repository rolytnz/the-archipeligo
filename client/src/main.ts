// modules
import * as BABYLON
from "@babylonjs/core";


// shared
import type {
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
    Text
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
    ProgressClientService,
    ProgressTrackingService
}
from "@/services/index.js";

import {
    PlanetSelectionPanel,
    RegionInfoPanel
}
from "@/ui/index.js";

import {
    Theme
}
from "@/styles/index.js";


Theme.initialize();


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


function enterGameplay(
    game: Game
): void {

    if (
        !scene
    ) {

        throw new Error(
            "No active scene."
        );
    }

    PlanetSelectionPanel.hide();

    hideScenePanels();

    GameplayRenderer.render(
        scene,
        game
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

    RegionInfoPanel.setExpeditionButtonEnabled(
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

        enterGameplay(
            game
        );
    }
    finally {

        expeditionStartInProgress =
            false;

        RegionInfoPanel.setExpeditionButtonEnabled(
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

    enterGameplay(
        game
    );
}


function parseGame(
    game: Game
): Game {

    game.exploredCells =
        new Uint8Array(
            game.exploredCells
        );

    return game;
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
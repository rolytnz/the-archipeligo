//modules
import * as BABYLON
from "@babylonjs/core";

//shared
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
    Logger,
    LogLevel
}
from "@archipeligo/shared";

Logger.setLevel(
    LogLevel.Debug
);

//local
import type {
    RenderMode
}
from "@/renderers/index.js";

import {
    GameplayRenderer,
    isRenderMode,
    getRenderModes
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
    Factory,
    ProgressWidget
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
//start
//

const canvas =
    document.getElementById(
        "renderCanvas"
    ) as HTMLCanvasElement;

const planetSelect =
    document.getElementById(
        "planetSelect"
    ) as HTMLSelectElement;

const controls =
    document.getElementById(
        "controls"
    ) as HTMLDivElement;

const loadPlanetButton =
    document.getElementById(
        "loadPlanetButton"
    ) as HTMLButtonElement;

const generatePlanetButton =
    document.getElementById(
        "generatePlanetButton"
    ) as HTMLButtonElement;

const renderModeSelect =
    document.getElementById(
        "renderMode"
    ) as HTMLSelectElement;

renderModeSelect.appendChild(
    Factory.createOption(
        "",
        "---"
    )
);

const status =
    document.getElementById(
        "status"
    ) as HTMLDivElement;

const planetGenerationContainer =
    document.getElementById(
        "planetGenerationProgress"
    ) as HTMLDivElement;
    
const planetGenerationWidget =
    new ProgressWidget(
        planetGenerationContainer
    );

const planetGenerationProgress =
    new ProgressClientService();

const planetGenerationTracking =
    new ProgressTrackingService(

        planetGenerationProgress,

        planetGenerationWidget
    );

const engine =
    new BABYLON.Engine(
        canvas,
        true
    );

let scene:
    BABYLON.Scene | undefined;

let currentPlanet:
    PlanetGenerationResult  | null = null;

let currentProfile:
    PlayerProfile | null =
    null;

function getRenderMode():
    RenderMode {

    const value =
        renderModeSelect.value;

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

                            console.error(
                                error
                            );

                            status.textContent =
                                error instanceof Error
                                    ? error.message
                                    : String(
                                        error
                                    );
                        }
                    );
                },
            onContinueExpedition:
                () => {

                    void continueExpedition();
                }
        }
    );
}

async function initialize():
    Promise<void> {

    currentProfile =
        await loadProfile();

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
            "Failed to load planet list."
        );
    }

    const planets:
        Planet[] =
            await response.json();

    planetSelect.innerHTML =
        "";

    for (
        const planet
        of planets
    ) {

        const option =
            document.createElement(
                "option"
            );

        option.value =
            planet.id;

        option.textContent =

            `${planet.id.substring(0, 8)}
            | ${planet.regionCount} regions`;


        planetSelect.appendChild(
            option
        );
    }
}

async function generatePlanet():
    Promise<void> {

    try {

        planetGenerationTracking.start(
            "planet-generation"
        );

        status.textContent =
            "Generating and saving planet...";

        const response =
            await fetch(
                "/api/planet"
            );

        if (
            !response.ok
        ) {

            let message =
                `HTTP ${response.status}`;

            try {

                const errorBody =
                    await response.json();

                if (
                    errorBody?.message
                ) {

                    message =
                        errorBody.message;
                }
            }
            catch {

                //
                // Ignore JSON parsing failures
                //
            }

            throw new Error(
                message
            );
        }

        const planet:
            PlanetGenerationResult =
                await response.json();

        currentPlanet =
            planet;

        rebuildScene();

        await refreshPlanetList();

        status.textContent =
            "";
    }
    catch (
        error
    ) {

        console.error(
            error
        );

        status.textContent =

            `Generation failed:

        ${
            error instanceof Error
                ? error.message
                : String(error)
        }`;
    }
}

async function loadPlanet():
    Promise<void> {

    try {

        const planetId =
            planetSelect.value;

        if (
            !planetId
        ) {
            throw new Error(
                "No planet selected."
            );
        }

        if (
            !currentProfile
        ) {
            throw new Error(
                "No player profile loaded."
            );
        }

        status.textContent =
            "Loading planet...";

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

        status.textContent =
            "";
    }
    catch (
        error
    ) {

        console.error(
            error
        );

        status.textContent =
            `Load failed:

        ${
            error instanceof Error
                ? error.message
                : String(
                    error
                )
        }`;
    }
}

generatePlanetButton.addEventListener(

    "click",

    () => {

        void generatePlanet();
    }
);

loadPlanetButton.addEventListener(

    "click",

    () => {

        void loadPlanet();
    }
);

renderModeSelect.addEventListener(

    "change",

    () => {

        if (
            !currentPlanet
        ) {

            return;
        }

        rebuildScene();

    }
);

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

            status.textContent =
                "Startup failed.";
        }
    );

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

    controls.hidden =
        true;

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
        !currentPlanet ||
        !currentProfile
    ) {

        throw new Error(
            "Cannot start expedition."
        );
    }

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
                method: "POST",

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

    const game: Game =
        await response.json();

    return parseGame(
        game
    );
}

async function restartGame(
    planetId: string,
    playerId: string
): Promise<Game> {

    const response =
        await fetch(
            `/api/game/${planetId}/${playerId}`,
            {
                method: "PUT"
            }
        );

    if (
        !response.ok
    ) {

        throw new Error(
            `HTTP ${response.status}`
        );
    }

    const game: Game =
        await response.json();

    return parseGame(
        game
    );
}

async function loadGame(
    planetId: string,
    playerId: string
): Promise<Game | null> {

    const response =
        await fetch(
            `/api/game/${planetId}/${playerId}`
        );

    if (
        response.status === 404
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

    const game: Game =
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

    Factory.clearDropdown(
        renderModeSelect
    );

    for (
        const mode
        of getRenderModes(
            game !== null
        )
    ) {
        renderModeSelect.appendChild(
            Factory.createOption(
                mode.value,
                mode.label
            )
        );
    }
}
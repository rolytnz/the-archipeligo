import type {
    TranslationShape
}
from "./Translation.js";

export const en = {

    application: {
        title: "The Archipeligo"
    },
    
    planet: {
        title: "Planet",
        selectPlaceholder: "Select a planet",
        renderModePlaceholder: "Select a view",
        load: "Load Selected Planet",
        generate: "Generate Planet",
        regions: "regions"
    },

    expedition: {
        start: "Start Expedition",
        continue: "Continue Expedition",
        restart: "Restart Expedition"
    },

    region: {
        title: "Region",
        current: "Current Region",
        location: "Current Location",
        area: "Area",
        temperature: "Temperature",
        moisture: "Moisture",
        volcanism: "Volcanism",
        islandDensity: "Island Density",
        ownedIslands: "Owned Islands",
        discoveredIslands: "Discovered Islands"
    },

    cartography: {
        title: "Cartography",
        islands: "Islands"
    },

    message: {
        generatingPlanet: "Generating and saving planet...",
        loadingPlanet: "Loading planet..."
    },

    renderMode: {
        default: "Default",
        cartographic: "Cartographic",
        regions: "Regions",
        temperature: "Temperature",
        moisture: "Moisture",
        storms: "Storms",
        volcanism: "Volcanism",
        resources: "Resources",
        islandDensity: "Island Density"
    },

    status: {
        starting: "Starting...",
        generatingSeed: "Generating seed...",
        generatingProtoRegions: "Generating proto-regions...",
        generatingRegionMesh: "Generating region mesh...",
        relaxingRegions: "Relaxing regions...",
        growingRegions: "Growing regions...",
        mergingRegions: "Merging regions...",
        smoothingRegionBoundaries: "Smoothing region boundaries...",
        smoothingRegions: "Smoothing regions...",
        namingRegions: "Naming regions...",
        generatingGameplayMesh: "Generating gameplay mesh...",
        mappingRegions: "Mapping regions...",
        calculatingStatistics: "Calculating statistics...",
        buildingPlanet: "Building planet...",
        planetGenerated: "Planet generated",
        savingPlanet: "Saving planet...",
        savingRegions: "Saving regions...",
        savingCells: "Saving cells...",
        savingMesh: "Saving mesh...",
        complete: "Complete ✔"
    },

    error: {
        generationFailed: "Planet generation failed.",
        loadFailed: "Planet loading failed.",
        startupFailed: "The game could not be started.",
        expeditionStartFailed: "The expedition could not be started.",
        expeditionContinueFailed: "The expedition could not be continued.",
        noPlanetSelected: "No planet selected.",
        expeditionNotFound: "Expedition not found.",
        noPlayerProfile: "No player profile loaded."
    }

} as const;

export type Translation =
    TranslationShape<typeof en>;
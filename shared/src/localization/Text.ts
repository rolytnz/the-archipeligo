import {
    LocalizationService
}
from "./LocalizationService.js";


export const Text = {

    get(
        key: string
    ): string {

        return LocalizationService.text(
            key
        );
    },

    //
    // Application
    //

    application: {
        title: "application.title"
    },
    
    //
    // Planet
    //

    planet: {
        title: "planet.title",
        selectPlaceholder: "planet.selectPlaceholder",
        renderModePlaceholder: "planet.renderModePlaceholder",
        load: "planet.load",
        generate: "planet.generate",
        regions: "planet.regions"
    },


    //
    // Expedition
    //

    expedition: {
        start: "expedition.start",
        continue: "expedition.continue",
        restart: "expedition.restart"
    },


    //
    // Region
    //

    region: {
        title: "region.title",
        current: "region.current",
        location: "region.location",
        area: "region.area",
        temperature: "region.temperature",
        moisture: "region.moisture",
        volcanism: "region.volcanism",
        islandDensity: "region.islandDensity",
        ownedIslands: "region.ownedIslands",
        discoveredIslands: "region.discoveredIslands"
    },

    //
    // Cartography
    //

    cartography: {
        title: "cartography.title",
        islands: "cartography.islands"
    },

    //
    // General Messages
    //

    message: {
        generatingPlanet: "message.generatingPlanet",
        loadingPlanet: "message.loadingPlanet"
    },

    //
    // Render Modes
    //

    renderMode: {
        default: "renderMode.default",
        cartographic: "renderMode.cartographic",
        regions: "renderMode.regions",
        temperature: "renderMode.temperature",
        moisture: "renderMode.moisture",
        storms: "renderMode.storms",
        volcanism: "renderMode.volcanism",
        resources: "renderMode.resources",
        islandDensity: "renderMode.islandDensity"
    },


    //
    // Progress
    //

    status: {
        starting: "status.starting",
        generatingSeed: "status.generatingSeed",
        generatingProtoRegions: "status.generatingProtoRegions",
        generatingRegionMesh: "status.generatingRegionMesh",
        relaxingRegions: "status.relaxingRegions",
        growingRegions: "status.growingRegions",
        mergingRegions: "status.mergingRegions",
        smoothingRegionBoundaries: "status.smoothingRegionBoundaries",
        smoothingRegions: "status.smoothingRegions",
        namingRegions: "status.namingRegions",
        generatingGameplayMesh: "status.generatingGameplayMesh",
        mappingRegions: "status.mappingRegions",
        calculatingStatistics: "status.calculatingStatistics",
        buildingPlanet: "status.buildingPlanet",
        planetGenerated: "status.planetGenerated",
        savingPlanet: "status.savingPlanet",
        savingRegions: "status.savingRegions",
        savingCells: "status.savingCells",
        savingMesh: "status.savingMesh",
        complete: "status.complete"
    },


    //
    // Errors
    //

    error: {
        generationFailed: "error.generationFailed",
        loadFailed: "error.loadFailed",
        startupFailed: "error.startupFailed",
        expeditionStartFailed: "error.expeditionStartFailed",
        expeditionContinueFailed: "error.expeditionContinueFailed",
        noPlanetSelected: "error.noPlanetSelected",
        expeditionNotFound: "error.expeditionNotFound",
        noPlayerProfile: "error.noPlayerProfile"
    }

} as const;
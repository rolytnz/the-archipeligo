import type {
    Translation
}
from "./en.js";


export const mi = {

    application: {
        title: "Te Ao Nui o Ngā Moutere"
    },
    
    planet: {
        title: "Ao",
        selectPlaceholder: "Tīpakohia tētahi ao",
        renderModePlaceholder: "Tīpakohia tētahi tirohanga",
        load: "Utaina te Ao kua Tīpakohia",
        generate: "Waihangatia he Ao",
        regions: "rohe"
    },

    expedition: {
        start: "Tīmata te Haerenga",
        continue: "Haere Tonu i te Haerenga",
        restart: "Tīmata Anō te Haerenga"
    },

    region: {
        title: "Rohe",
        current: "Rohe o Nāianei",
        location: "Tauwāhi o Nāianei",
        area: "Horahanga",
        temperature: "Pāmahana",
        moisture: "Haumākū",
        volcanism: "Mahi Puia",
        islandDensity: "Kiato Moutere",
        ownedIslands: "Ngā Moutere Nōu",
        discoveredIslands: "Ngā Moutere Kua Kitea"
    },

    cartography: {
        title: "Mahere Whenua",
        islands: "Ngā Moutere"
    },

    message: {
        generatingPlanet: "E waihanga ana, e tiaki ana hoki i te ao...",
        loadingPlanet: "E uta ana i te ao..."
    },

    renderMode: {
        default: "Taunoa",
        cartographic: "Mahere Whenua",
        regions: "Ngā Rohe",
        temperature: "Pāmahana",
        moisture: "Haumākū",
        storms: "Ngā Āwhā",
        volcanism: "Mahi Puia",
        resources: "Ngā Rauemi",
        islandDensity: "Kiato Moutere"
    },

    status: {
        starting: "E Tīmata Ana",
        generatingSeed: "E Waihanga Ana i te Kākano",
        generatingProtoRegions: "E Waihanga Ana i Ngā Rohe Tīmatanga",
        generatingRegionMesh: "E Waihanga Ana i te Mata Rohe",
        relaxingRegions: "E Whakarite Ana i Ngā Rohe",
        growingRegions: "E Whakawhānui Ana i Ngā Rohe",
        mergingRegions: "E Whakakotahi Ana i Ngā Rohe",
        smoothingRegionBoundaries: "E Whakaene Ana i Ngā Paenga Rohe",
        smoothingRegions: "E Whakaene Ana i Ngā Rohe",
        namingRegions: "E Whakaingoa Ana i Ngā Rohe",
        generatingGameplayMesh: "E Waihanga Ana i te Mata Tākaro",
        mappingRegions: "E Mahere Ana i Ngā Rohe",
        calculatingStatistics: "E Tātai Ana i Ngā Tauanga",
        buildingPlanet: "E Hanga Ana i te Ao",
        planetGenerated: "Kua Waihangatia te Ao",
        savingPlanet: "E Tiaki Ana i te Ao",
        savingRegions: "E Tiaki Ana i Ngā Rohe",
        savingCells: "E Tiaki Ana i Ngā Pūtau",
        savingMesh: "E Tiaki Ana i te Mata",
        complete: "Kua Oti ✔"
    },

    error: {
        generationFailed: "I rahua te waihanga i te ao.",
        loadFailed: "I rahua te uta i te ao.",
        startupFailed: "Kāore i taea te tīmata i te kēmu.",
        expeditionStartFailed: "Kāore i taea te tīmata i te haerenga.",
        expeditionContinueFailed: "Kāore i taea te haere tonu i te haerenga.",
        noPlanetSelected: "Kāore he ao i tīpakohia.",
        expeditionNotFound: "Kāore i kitea te haerenga.",
        noPlayerProfile: "Kāore he kōtaha kaitākaro i utaina."
    }

} as const satisfies Translation;
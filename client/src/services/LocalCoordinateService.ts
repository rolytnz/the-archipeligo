import * as BABYLON
from "@babylonjs/core";

import {
    PlanetConstants,
    WorldPosition
}
from "@archipeligo/shared";

export class LocalCoordinateService {

    public static toLocalPosition(
        renderOrigin: WorldPosition,
        worldPosition: WorldPosition
    ): BABYLON.Vector3 {

        const latitudeRadians =
            renderOrigin.elevation *
            Math.PI /
            180;

        const deltaBearingRadians =
            WorldPosition
                .shortestBearingDelta(
                    renderOrigin.bearing,
                    worldPosition.bearing
                ) *
            Math.PI /
            180;

        const deltaElevationRadians =
            (
                worldPosition.elevation -
                renderOrigin.elevation
            ) *
            Math.PI /
            180;

        const radiusMetres =
            PlanetConstants.RadiusKm *
            1000;

        const eastMetres =
            deltaBearingRadians *
            Math.cos(
                latitudeRadians
            ) *
            radiusMetres;

        const northMetres =
            deltaElevationRadians *
            radiusMetres;

        return new BABYLON.Vector3(

            eastMetres,

            0,

            northMetres
        );
    }
}
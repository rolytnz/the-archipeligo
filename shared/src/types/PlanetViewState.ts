import type {
    Game,
    CameraState,
    Region,
}
from "./index.js";

import type {
    Vector3
}
from "../math/index.js";

export interface PlanetViewState {

    camera:
        CameraState | null;

    planetRotation:
        Vector3;

    selectedRegion:
        Region | null;

    activeGame:
        Game | null;
}

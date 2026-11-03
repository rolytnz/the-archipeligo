import type {
    CameraState,
    Region,
    Vector3
}
from "@archipeligo/shared";

export interface PlanetViewState {

    camera:
        CameraState | null;

    planetRotation:
      Vector3;

    selectedRegion:
        Region | null;
}
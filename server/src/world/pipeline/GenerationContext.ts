import type {
    Planet,
    PlanetMesh,
    Region
}
from "@archipeligo/shared";

import {
    PlanetMath
}
from "@archipeligo/shared";

//
//start
//

export interface GenerationContext {

    planet: Planet;

    regions: Region[];

    mesh: PlanetMesh;

    geometry: typeof PlanetMath;
}
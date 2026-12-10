import type {
    Planet,
    Region
}
from "./index.js";



//
// Planet metadata and its Regions: what the
// strategic view needs alongside the sd5
// PlanetView. No cells, no sd8 mesh.
//
// Sent as binary (PlanetSummaryCodec, APS1).
//
export interface PlanetSummary {

    planet:
        Planet;

    regions:
        Region[];
}

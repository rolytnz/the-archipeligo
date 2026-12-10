//
// The explored part of the sd8 mesh, for the
// cartographic view.
//
// Contains every sd8 triangle with at least
// one discovered corner. Corners that are not
// discovered form the fringe: the client
// fades them to transparent so the explored
// area has a soft edge.
//
// Vertices are re-indexed from 0, so the
// overlay is small: roughly 60 KB per 1,000
// discovered cells.
//
// Sent as binary (ExplorationCodec, AEX1).
//
export interface ExplorationOverlay {

    //
    // xyz per vertex, same frame and radius
    // as PlanetView.
    //
    vertices:
        Float32Array;

    //
    // Uint16 when vertexCount <= 65,535,
    // otherwise Uint32.
    //
    indices:
        Uint16Array | Uint32Array;

    //
    // Per vertex: 1 = discovered, 0 = fringe.
    //
    explored:
        Uint8Array;

    //
    // Overlay vertex of the player's current
    // cell, or null if it is not present.
    //
    currentVertex:
        number | null;
}

import type {
    Planet,
    PlanetView,
    Region,
    WorldPosition
}
from "@archipeligo/shared";



//
// Everything the strategic (orbital) view
// needs: planet metadata, regions and the
// sd5 PlanetView geometry. No sd8 mesh.
//
export interface StrategicPlanet {

    planet:
        Planet;

    regions:
        Region[];

    view:
        PlanetView;
}



//
// Number of sd5 vertices owned by each
// Region. Used for approximate areas.
//
export function countRegionVertices(
    view: PlanetView
): Map<number, number> {

    const counts =
        new Map<
            number,
            number
        >();

    for (
        const regionId
        of view.vertexRegionIds
    ) {

        counts.set(
            regionId,
            (
                counts.get(
                    regionId
                ) ?? 0
            ) + 1
        );
    }

    return counts;
}



//
// Approximate Region area from its share
// of sd5 vertices. sd5 icosphere vertices
// cover near-equal areas, so this is within
// a few percent of the sd8 cell count.
//
export function regionAreaKm2(
    strategicPlanet: StrategicPlanet,
    vertexCounts: Map<number, number>,
    region: Region
): number {

    const radiusKm =
        strategicPlanet.planet.radiusKm;

    const planetAreaKm2 =
        4 *
        Math.PI *
        radiusKm *
        radiusKm;

    const regionVertexCount =
        vertexCounts.get(
            region.id
        ) ?? 0;

    return (
        planetAreaKm2 *
        regionVertexCount
    ) /
    strategicPlanet.view.vertexCount;
}



//
// Region at a world position, using the
// nearest sd5 vertex. Exact away from
// borders; within one sd5 cell (~2,100 km)
// of a border it may name the neighbour.
//
export function findRegionAt(
    strategicPlanet: StrategicPlanet,
    position: WorldPosition
): Region | undefined {

    const {
        view,
        regions
    } = strategicPlanet;

    const target =
        position.toCartesian();

    const length =
        Math.sqrt(
            target.x * target.x +
            target.y * target.y +
            target.z * target.z
        ) || 1;

    const tx =
        target.x / length;

    const ty =
        target.y / length;

    const tz =
        target.z / length;

    let nearestVertex =
        0;

    let bestDot =
        -Infinity;

    for (
        let vertex = 0;
        vertex < view.vertexCount;
        vertex++
    ) {

        const offset =
            vertex * 3;

        const dot =
            view.vertices[offset]! * tx +
            view.vertices[offset + 1]! * ty +
            view.vertices[offset + 2]! * tz;

        if (
            dot > bestDot
        ) {

            bestDot =
                dot;

            nearestVertex =
                vertex;
        }
    }

    const regionId =
        view.vertexRegionIds[
            nearestVertex
        ];

    return regions.find(
        (
            region: Region
        ) =>
            region.id ===
            regionId
    );
}

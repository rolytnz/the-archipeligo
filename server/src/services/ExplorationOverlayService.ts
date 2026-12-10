import {
    type ExplorationOverlay,
    type Game,
    Logger
}
from "@archipeligo/shared";

import type {
    IPlanetMeshRepository,
    PlanetMeshGeometry
}
from "@/world/repositories/index.js";



//
// Builds the cartographic exploration overlay
// from a game's explored-cells bitmap and the
// planet's sd8 mesh.
//
// sd8 cell i is sd8 vertex i, so a cell is
// "discovered" when bit i of the bitmap is
// set. Every triangle with at least one
// discovered corner is included; its other
// corners become the fringe.
//
// The sd8 geometry (~24 MB per planet) is
// cached in memory for the most recently
// used planets, so only the first request
// for a planet reads it from Postgres.
//
export class ExplorationOverlayService {



    private static readonly MaximumCachedPlanets =
        2;



    private static readonly MaximumUint16Vertices =
        65_535;



    private readonly meshRepository:
        IPlanetMeshRepository;



    //
    // Promises, so concurrent requests for an
    // uncached planet share one database read.
    // Map order is least recently used first.
    //
    private readonly geometryCache =
        new Map<
            string,
            Promise<PlanetMeshGeometry>
        >();




    public constructor(
        meshRepository: IPlanetMeshRepository
    ) {

        this.meshRepository =
            meshRepository;
    }




    public async build(
        game: Game
    ): Promise<ExplorationOverlay> {

        const started =
            performance.now();

        const {
            vertices,
            indices
        } =
            await this.geometry(
                game.planetId
            );

        const vertexCount =
            vertices.length / 3;

        const bits =
            game.exploredCells;

        if (
            bits.length <
                Math.ceil(
                    vertexCount / 8
                )
        ) {

            throw new Error(
                `Explored-cells bitmap is ${bits.length} bytes; ` +
                `${vertexCount} cells need ` +
                `${Math.ceil(vertexCount / 8)}.`
            );
        }

        //
        // remap[sd8 vertex] = overlay vertex,
        // or -1 when not yet included.
        //
        const remap =
            new Int32Array(
                vertexCount
            ).fill(
                -1
            );

        const sourceVertices:
            number[] =
                [];

        const overlayIndices:
            number[] =
                [];

        for (
            let i = 0;
            i < indices.length;
            i += 3
        ) {

            const a =
                indices[i]!;

            const b =
                indices[i + 1]!;

            const c =
                indices[i + 2]!;

            const touchesExplored =
                (
                    (
                        bits[a >> 3]! >>
                        (a & 7)
                    ) |
                    (
                        bits[b >> 3]! >>
                        (b & 7)
                    ) |
                    (
                        bits[c >> 3]! >>
                        (c & 7)
                    )
                ) &
                1;

            if (
                touchesExplored ===
                    0
            ) {

                continue;
            }

            for (
                const corner
                of [
                    a,
                    b,
                    c
                ]
            ) {

                let mapped =
                    remap[corner]!;

                if (
                    mapped < 0
                ) {

                    mapped =
                        sourceVertices.length;

                    remap[corner] =
                        mapped;

                    sourceVertices.push(
                        corner
                    );
                }

                overlayIndices.push(
                    mapped
                );
            }
        }

        const overlayVertexCount =
            sourceVertices.length;

        const overlayVertices =
            new Float32Array(
                overlayVertexCount * 3
            );

        const explored =
            new Uint8Array(
                overlayVertexCount
            );

        let exploredCount =
            0;

        for (
            let v = 0;
            v < overlayVertexCount;
            v++
        ) {

            const source =
                sourceVertices[v]!;

            overlayVertices[v * 3] =
                vertices[source * 3]!;

            overlayVertices[v * 3 + 1] =
                vertices[source * 3 + 1]!;

            overlayVertices[v * 3 + 2] =
                vertices[source * 3 + 2]!;

            const flag =
                (
                    bits[source >> 3]! >>
                    (source & 7)
                ) &
                1;

            explored[v] =
                flag;

            exploredCount +=
                flag;
        }

        const currentCellId =
            game.currentCellId;

        const currentMapped =
            currentCellId >= 0 &&
            currentCellId < vertexCount
                ? remap[currentCellId]!
                : -1;

        const overlay: ExplorationOverlay = {

            vertices:
                overlayVertices,

            indices:
                overlayVertexCount <=
                    ExplorationOverlayService
                        .MaximumUint16Vertices
                    ? new Uint16Array(
                        overlayIndices
                    )
                    : new Uint32Array(
                        overlayIndices
                    ),

            explored,

            currentVertex:
                currentMapped >= 0
                    ? currentMapped
                    : null
        };

        Logger.debug(
            `Exploration overlay for planet '${game.planetId}', ` +
            `player '${game.playerId}': ` +
            `${exploredCount} discovered, ` +
            `${overlayVertexCount - exploredCount} fringe, ` +
            `${overlayIndices.length / 3} triangles, ` +
            `${(
                performance.now() -
                started
            ).toFixed(
                1
            )} ms.`
        );

        return overlay;
    }




    //
    // Drop a planet's cached geometry, e.g.
    // after it is regenerated or deleted.
    //
    public invalidate(
        planetId: string
    ): void {

        this.geometryCache.delete(
            planetId
        );
    }




    private geometry(
        planetId: string
    ): Promise<PlanetMeshGeometry> {

        const cached =
            this.geometryCache.get(
                planetId
            );

        if (
            cached
        ) {

            //
            // Move to most recently used.
            //
            this.geometryCache.delete(
                planetId
            );

            this.geometryCache.set(
                planetId,
                cached
            );

            return cached;
        }

        const loading =
            this.meshRepository
                .loadGeometry(
                    planetId
                )
                .then(
                    (
                        geometry: PlanetMeshGeometry | null
                    ) => {

                        if (
                            !geometry
                        ) {

                            throw new Error(
                                `Planet mesh for '${planetId}' not found.`
                            );
                        }

                        return geometry;
                    }
                );

        //
        // A failed load must not stay cached.
        //
        loading.catch(
            () => {

                if (
                    this.geometryCache.get(
                        planetId
                    ) ===
                        loading
                ) {

                    this.geometryCache.delete(
                        planetId
                    );
                }
            }
        );

        this.geometryCache.set(
            planetId,
            loading
        );

        while (
            this.geometryCache.size >
                ExplorationOverlayService
                    .MaximumCachedPlanets
        ) {

            const oldest =
                this.geometryCache
                    .keys()
                    .next()
                    .value;

            if (
                oldest === undefined
            ) {

                break;
            }

            this.geometryCache.delete(
                oldest
            );
        }

        return loading;
    }
}

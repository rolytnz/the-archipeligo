import {
    PlanetMath
}
from "@archipeligo/shared";

import type {
    PlanetMesh,
    WorldPosition
}
from "@archipeligo/shared";

import type {
    IRegionMeshMappingService
}
from "./IRegionMeshMappingService.js";


export class RegionMeshMappingService
    implements IRegionMeshMappingService {

    private static readonly BoundarySearchDepth =
        3;
        
//Keep BoundarySearchDepth = 3 initially. Increasing it raises generation cost and may blur macro shapes.

    private static readonly BoundarySmoothingScale =
        1.5;

//Increase BoundarySmoothingScale toward 1.75 if boundaries still look too rough.
//Reduce it toward 1.25 if regions become overly rounded or narrow features disappear.

    public map(
        regionMesh: PlanetMesh,
        gameplayMesh: PlanetMesh
    ): void {

        if (
            regionMesh.cells.length === 0
        ) {
            throw new Error(
                "Cannot map from an empty region mesh."
            );
        }

        if (
            gameplayMesh.cells.length === 0
        ) {
            throw new Error(
                "Cannot map onto an empty gameplay mesh."
            );
        }

        const sharedCellCount =
            Math.min(
                regionMesh.cells.length,
                gameplayMesh.cells.length
            );

        let searchCellId =
            0;

        for (
            let cellId = 0;
            cellId <
                gameplayMesh.cells.length;
            cellId++
        ) {
            const gameplayCell =
                gameplayMesh.cells[
                    cellId
                ];

            if (
                !gameplayCell
            ) {
                continue;
            }

            let nearestRegionCellId:
                number;

            //
            // The sd5 vertices retain their indexes
            // when the icosphere is refined to sd8.
            //
            if (
                cellId <
                sharedCellCount
            ) {
                nearestRegionCellId =
                    cellId;
            }
            else {
                nearestRegionCellId =
                    this.findNearestRegionCell(
                        gameplayCell.center,
                        regionMesh,
                        searchCellId
                    );

                searchCellId =
                    nearestRegionCellId;
            }

            gameplayCell.regionId =
                this.resolveRegionId(
                    gameplayCell.center,
                    regionMesh,
                    nearestRegionCellId
                );
        }
    }

    private resolveRegionId(
        position: WorldPosition,
        regionMesh: PlanetMesh,
        nearestCellId: number
    ): string {

        const nearestCell =
            regionMesh.cells[
                nearestCellId
            ];

        if (
            !nearestCell
        ) {
            throw new Error(
                `Region mesh cell '${nearestCellId}' not found.`
            );
        }

        //
        // Interior cells do not require boundary
        // refinement. This keeps most mappings cheap.
        //
        if (
            this.isInteriorCell(
                regionMesh,
                nearestCellId
            )
        ) {
            return nearestCell.regionId;
        }

        const candidateCellIds =
            this.collectNearbyCells(
                regionMesh,
                nearestCellId,
                RegionMeshMappingService
                    .BoundarySearchDepth
            );

        const smoothingDistance =
            this.calculateSmoothingDistance(
                regionMesh,
                nearestCellId
            );

        const regionScores =
            new Map<
                string,
                number
            >();

        for (
            const candidateCellId
            of candidateCellIds
        ) {
            const candidateCell =
                regionMesh.cells[
                    candidateCellId
                ];

            if (
                !candidateCell
            ) {
                continue;
            }

            const distance =
                PlanetMath.angularDistance(
                    position,
                    candidateCell.center
                );

            const weight =
                this.gaussianWeight(
                    distance,
                    smoothingDistance
                );

            regionScores.set(
                candidateCell.regionId,
                (
                    regionScores.get(
                        candidateCell.regionId
                    ) ?? 0
                ) +
                weight
            );
        }

        let selectedRegionId =
            nearestCell.regionId;

        let strongestScore =
            regionScores.get(
                selectedRegionId
            ) ?? 0;

        for (
            const [
                regionId,
                score
            ]
            of regionScores
        ) {
            if (
                score <=
                strongestScore
            ) {
                continue;
            }

            selectedRegionId =
                regionId;

            strongestScore =
                score;
        }

        return selectedRegionId;
    }

    private isInteriorCell(
        mesh: PlanetMesh,
        cellId: number
    ): boolean {

        const cell =
            mesh.cells[
                cellId
            ];

        if (
            !cell
        ) {
            return false;
        }

        const offset =
            cellId * 6;

        for (
            let index = 0;
            index < 6;
            index++
        ) {
            const neighborCellId =
                mesh.neighbors[
                    offset +
                    index
                ] ?? -1;

            if (
                neighborCellId < 0
            ) {
                continue;
            }

            const neighbor =
                mesh.cells[
                    neighborCellId
                ];

            if (
                !neighbor
            ) {
                continue;
            }

            if (
                neighbor.regionId !==
                cell.regionId
            ) {
                return false;
            }
        }

        return true;
    }

    private collectNearbyCells(
        mesh: PlanetMesh,
        startCellId: number,
        maximumDepth: number
    ): Set<number> {

        const visited =
            new Set<number>();

        visited.add(
            startCellId
        );

        let frontier:
            number[] = [
                startCellId
            ];

        for (
            let depth = 0;
            depth < maximumDepth;
            depth++
        ) {
            const nextFrontier:
                number[] =
                [];

            for (
                const cellId
                of frontier
            ) {
                const offset =
                    cellId * 6;

                for (
                    let index = 0;
                    index < 6;
                    index++
                ) {
                    const neighborCellId =
                        mesh.neighbors[
                            offset +
                            index
                        ] ?? -1;

                    if (
                        neighborCellId < 0 ||
                        visited.has(
                            neighborCellId
                        )
                    ) {
                        continue;
                    }

                    visited.add(
                        neighborCellId
                    );

                    nextFrontier.push(
                        neighborCellId
                    );
                }
            }

            frontier =
                nextFrontier;

            if (
                frontier.length === 0
            ) {
                break;
            }
        }

        return visited;
    }

    private calculateSmoothingDistance(
        mesh: PlanetMesh,
        cellId: number
    ): number {

        const cell =
            mesh.cells[
                cellId
            ];

        if (
            !cell
        ) {
            return 1;
        }

        const offset =
            cellId * 6;

        let totalDistance =
            0;

        let neighborCount =
            0;

        for (
            let index = 0;
            index < 6;
            index++
        ) {
            const neighborCellId =
                mesh.neighbors[
                    offset +
                    index
                ] ?? -1;

            if (
                neighborCellId < 0
            ) {
                continue;
            }

            const neighbor =
                mesh.cells[
                    neighborCellId
                ];

            if (
                !neighbor
            ) {
                continue;
            }

            totalDistance +=
                PlanetMath.angularDistance(
                    cell.center,
                    neighbor.center
                );

            neighborCount++;
        }

        if (
            neighborCount === 0
        ) {
            return 1;
        }

        const averageNeighborDistance =
            totalDistance /
            neighborCount;

        return (
            averageNeighborDistance *
            RegionMeshMappingService
                .BoundarySmoothingScale
        );
    }

    private gaussianWeight(
        distance: number,
        smoothingDistance: number
    ): number {

        if (
            smoothingDistance <= 0
        ) {
            return 0;
        }

        const normalizedDistance =
            distance /
            smoothingDistance;

        return Math.exp(
            -0.5 *
            normalizedDistance *
            normalizedDistance
        );
    }

    private findNearestRegionCell(
        position: WorldPosition,
        regionMesh: PlanetMesh,
        startCellId: number
    ): number {

        let currentCellId =
            startCellId;

        let currentDistance =
            this.distanceToCell(
                position,
                regionMesh,
                currentCellId
            );

        while (
            true
        ) {
            const neighbors =
                this.getNeighbors(
                    regionMesh,
                    currentCellId
                );

            let nearestCellId =
                currentCellId;

            let nearestDistance =
                currentDistance;

            for (
                const neighborCellId
                of neighbors
            ) {
                const distance =
                    this.distanceToCell(
                        position,
                        regionMesh,
                        neighborCellId
                    );

                if (
                    distance >=
                    nearestDistance
                ) {
                    continue;
                }

                nearestCellId =
                    neighborCellId;

                nearestDistance =
                    distance;
            }

            if (
                nearestCellId ===
                currentCellId
            ) {
                return currentCellId;
            }

            currentCellId =
                nearestCellId;

            currentDistance =
                nearestDistance;
        }
    }

    private distanceToCell(
        position: WorldPosition,
        regionMesh: PlanetMesh,
        cellId: number
    ): number {

        const cell =
            regionMesh.cells[
                cellId
            ];

        if (
            !cell
        ) {
            return Number.POSITIVE_INFINITY;
        }

        return PlanetMath.angularDistance(
            position,
            cell.center
        );
    }

    private getNeighbors(
        mesh: PlanetMesh,
        cellId: number
    ): number[] {

        const neighbors:
            number[] =
            [];

        const offset =
            cellId * 6;

        for (
            let index = 0;
            index < 6;
            index++
        ) {
            const neighborCellId =
                mesh.neighbors[
                    offset +
                    index
                ] ?? -1;

            if (
                neighborCellId < 0
            ) {
                continue;
            }

            neighbors.push(
                neighborCellId
            );
        }

        return neighbors;
    }
}
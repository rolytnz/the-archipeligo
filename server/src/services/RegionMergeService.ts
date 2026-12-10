import {
    PlanetMath
}
from "@archipeligo/shared";

import type {
    PlanetMesh,
    Region
}
from "@archipeligo/shared";

import type {
    IRegionMergeService
}
from "./IRegionMergeService.js";

import type {
    ISeedService
}
from "./ISeedService.js";


export class RegionMergeService
    implements IRegionMergeService {

    public constructor(
        private readonly seedService:
            ISeedService
    ) {}

    public merge(
        planetSeed: bigint,
        protoRegions: Region[],
        mesh: PlanetMesh,
        targetRegionCount: number
    ): Region[] {

        if (
            protoRegions.length !==
            targetRegionCount * 2
        ) {
            throw new Error(
                "RegionMergeService currently requires exactly twice as many proto-regions as final regions."
            );
        }

        if (
            targetRegionCount < 4
        ) {
            throw new Error(
                "Target region count must be at least four."
            );
        }

        const adjacency =
            this.buildAdjacency(
                protoRegions,
                mesh
            );

        const unassignedRegionIds =
            new Set<number>(
                protoRegions.map(
                    (
                        region: Region
                    ) =>
                        region.id
                )
            );

        const groups:
            number[][] =
            [];

        const tripleCount =
            Math.floor(
                targetRegionCount /
                4
            );

        const pairCount =
            Math.floor(
                targetRegionCount /
                2
            );

        const singleCount =
            targetRegionCount -
            tripleCount -
            pairCount;

        for (
            let groupIndex = 0;
            groupIndex < tripleCount;
            groupIndex++
        ) {
            const group =
                this.takeConnectedGroup(
                    planetSeed,
                    `triple-${groupIndex}`,
                    3,
                    unassignedRegionIds,
                    adjacency
                );

            groups.push(
                group
            );
        }

        for (
            let groupIndex = 0;
            groupIndex < pairCount;
            groupIndex++
        ) {
            const group =
                this.takeConnectedGroup(
                    planetSeed,
                    `pair-${groupIndex}`,
                    2,
                    unassignedRegionIds,
                    adjacency
                );

            groups.push(
                group
            );
        }

        for (
            let groupIndex = 0;
            groupIndex < singleCount;
            groupIndex++
        ) {
            const group =
                this.takeConnectedGroup(
                    planetSeed,
                    `single-${groupIndex}`,
                    1,
                    unassignedRegionIds,
                    adjacency
                );

            groups.push(
                group
            );
        }

        if (
            unassignedRegionIds.size !== 0
        ) {
            throw new Error(
                `${unassignedRegionIds.size} proto-regions remain unassigned after merging.`
            );
        }

        if (
            groups.length !==
            targetRegionCount
        ) {
            throw new Error(
                `Expected ${targetRegionCount} merged regions but created ${groups.length}.`
            );
        }

        return this.buildMergedRegions(
            planetSeed,
            protoRegions,
            groups,
            mesh
        );
    }

    private buildAdjacency(
        regions: Region[],
        mesh: PlanetMesh
    ): Map<number, Set<number>> {

        const adjacency =
            new Map<
                number,
                Set<number>
            >();

        for (
            const region
            of regions
        ) {
            adjacency.set(
                region.id,
                new Set<number>()
            );
        }

        for (
            let cellId = 0;
            cellId < mesh.cells.length;
            cellId++
        ) {
            const cell =
                mesh.cells[
                    cellId
                ];

            if (
                !cell
            ) {
                continue;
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
                        offset + index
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
                    !neighbor ||
                    neighbor.regionId ===
                    cell.regionId
                ) {
                    continue;
                }

                adjacency
                    .get(
                        cell.regionId
                    )
                    ?.add(
                        neighbor.regionId
                    );

                adjacency
                    .get(
                        neighbor.regionId
                    )
                    ?.add(
                        cell.regionId
                    );
            }
        }

        return adjacency;
    }

    private takeConnectedGroup(
        planetSeed: bigint,
        domain: string,
        requiredSize: number,
        unassignedRegionIds: Set<number>,
        adjacency: Map<number, Set<number>>
    ): number[] {

        const orderedRegionIds =
            this.orderRegionIds(
                planetSeed,
                domain,
                unassignedRegionIds
            );

        for (
            const startingRegionId
            of orderedRegionIds
        ) {
            const group =
                this.tryBuildGroup(
                    planetSeed,
                    domain,
                    startingRegionId,
                    requiredSize,
                    unassignedRegionIds,
                    adjacency
                );

            if (
                group.length !==
                requiredSize
            ) {
                continue;
            }

            for (
                const regionId
                of group
            ) {
                unassignedRegionIds.delete(
                    regionId
                );
            }

            return group;
        }

        throw new Error(
            `Unable to create a connected region group of size ${requiredSize}.`
        );
    }

    private tryBuildGroup(
        planetSeed: bigint,
        domain: string,
        startingRegionId: number,
        requiredSize: number,
        unassignedRegionIds: Set<number>,
        adjacency: Map<number, Set<number>>
    ): number[] {

        const group:
            number[] = [
                startingRegionId
            ];

        const groupIds =
            new Set<number>(
                group
            );

        while (
            group.length < requiredSize
        ) {
            const candidates =
                new Set<number>();

            for (
                const regionId
                of group
            ) {
                const neighbors =
                    adjacency.get(
                        regionId
                    );

                if (
                    !neighbors
                ) {
                    continue;
                }

                for (
                    const neighborRegionId
                    of neighbors
                ) {
                    if (
                        !unassignedRegionIds.has(
                            neighborRegionId
                        ) ||
                        groupIds.has(
                            neighborRegionId
                        )
                    ) {
                        continue;
                    }

                    candidates.add(
                        neighborRegionId
                    );
                }
            }

            if (
                candidates.size === 0
            ) {
                break;
            }

            const orderedCandidates =
                this.orderRegionIds(
                    planetSeed,
                    `${domain}-member-${group.length}`,
                    candidates
                );

            const selectedRegionId =
                orderedCandidates[0];

            if (
                selectedRegionId === undefined
            ) {
                break;
            }

            group.push(
                selectedRegionId
            );

            groupIds.add(
                selectedRegionId
            );
        }

        return group;
    }

    private orderRegionIds(
        planetSeed: bigint,
        domain: string,
        regionIds: Iterable<number>
    ): number[] {

        return [
            ...regionIds
        ]
        .map(
            (
                regionId: number
            ) => {

                const seed =
                    this.seedService.deriveSeed(
                        planetSeed,
                        `${domain}-${regionId}`
                    );

                return {
                    regionId,
                    seed
                };
            }
        )
        .sort(
            (
                left,
                right
            ) => {

                if (
                    left.seed <
                    right.seed
                ) {
                    return -1;
                }

                if (
                    left.seed >
                    right.seed
                ) {
                    return 1;
                }

                return (
                    left.regionId -
                    right.regionId
                );
            }
        )
        .map(
            entry =>
                entry.regionId
        );
    }

    private buildMergedRegions(
        planetSeed: bigint,
        protoRegions: Region[],
        groups: number[][],
        mesh: PlanetMesh
    ): Region[] {

        const protoRegionLookup =
            new Map<
                number,
                Region
            >();

        for (
            const region
            of protoRegions
        ) {
            protoRegionLookup.set(
                region.id,
                region
            );
        }

        const protoRegionCellCounts =
            this.countRegionCells(
                mesh
            );

        const protoToFinalRegionId =
            new Map<
                number,
                number
            >();

        for (
            let regionIndex = 0;
            regionIndex < groups.length;
            regionIndex++
        ) {
            const finalRegionId =
                regionIndex;

            const group =
                groups[
                    regionIndex
                ];

            if (
                !group
            ) {
                continue;
            }

            for (
                const protoRegionId
                of group
            ) {
                protoToFinalRegionId.set(
                    protoRegionId,
                    finalRegionId
                );
            }
        }

        for (
            const cell
            of mesh.cells
        ) {
            const finalRegionId =
                protoToFinalRegionId.get(
                    cell.regionId
                );

            if (
                finalRegionId === undefined
            ) {
                throw new Error(
                    `No merged region found for proto-region '${cell.regionId}'.`
                );
            }

            cell.regionId =
                finalRegionId;
        }

        const mergedRegions:
            Region[] =
            [];

        for (
            let regionIndex = 0;
            regionIndex < groups.length;
            regionIndex++
        ) {
            const group =
                groups[
                    regionIndex
                ];

            if (
                !group ||
                group.length === 0
            ) {
                throw new Error(
                    `Merged region group '${regionIndex}' is empty.`
                );
            }

            const finalRegionId =
                regionIndex;

            const mergedRegion =
                this.buildMergedRegion(
                    planetSeed,
                    regionIndex,
                    finalRegionId,
                    group,
                    protoRegionLookup,
                    protoRegionCellCounts,
                    mesh
                );

            mergedRegions.push(
                mergedRegion
            );
        }

        return mergedRegions;
    }

    private buildMergedRegion(
        planetSeed: bigint,
        regionIndex: number,
        regionId: number,
        protoRegionIds: number[],
        protoRegionLookup: Map<number, Region>,
        protoRegionCellCounts: Map<number, number>,
        mesh: PlanetMesh
    ): Region {

        let totalWeight =
            0;

        let temperature =
            0;

        let moisture =
            0;

        let volcanism =
            0;

        let islandDensity =
            0;

        let ancientActivity =
            0;

        let anomalyActivity =
            0;

        for (
            const protoRegionId
            of protoRegionIds
        ) {
            const protoRegion =
                protoRegionLookup.get(
                    protoRegionId
                );

            if (
                !protoRegion
            ) {
                throw new Error(
                    `Proto-region '${protoRegionId}' not found.`
                );
            }

            const weight =
                protoRegionCellCounts.get(
                    protoRegionId
                ) ?? 1;

            totalWeight +=
                weight;

            temperature +=
                protoRegion.climate.temperature *
                weight;

            moisture +=
                protoRegion.climate.moisture *
                weight;

            volcanism +=
                protoRegion.geology.volcanism *
                weight;

            islandDensity +=
                protoRegion.geology.islandDensity *
                weight;

            ancientActivity +=
                protoRegion.activity.ancientActivity *
                weight;

            anomalyActivity +=
                protoRegion.activity.anomalyActivity *
                weight;
        }

        if (
            totalWeight <= 0
        ) {
            throw new Error(
                `Merged region '${regionId}' has no weight.`
            );
        }

        const site =
            this.calculateRegionSite(
                regionId,
                mesh
            );

        const seed =
            this.seedService.deriveSeed(
                planetSeed,
                `merged-region-${regionIndex}`
            );

        return {
            id:
                regionId,

            name:
                `Region ${regionIndex}`,

            seed,

            site,

            climate: {
                temperature:
                    temperature /
                    totalWeight,

                moisture:
                    moisture /
                    totalWeight
            },

            geology: {
                volcanism:
                    volcanism /
                    totalWeight,

                islandDensity:
                    islandDensity /
                    totalWeight
            },

            activity: {
                ancientActivity:
                    ancientActivity /
                    totalWeight,

                anomalyActivity:
                    anomalyActivity /
                    totalWeight
            }
        };
    }

    private calculateRegionSite(
        regionId: number,
        mesh: PlanetMesh
    ): Region["site"] {

        let x =
            0;

        let y =
            0;

        let z =
            0;

        let count =
            0;

        for (
            const cell
            of mesh.cells
        ) {
            if (
                cell.regionId !==
                regionId
            ) {
                continue;
            }

            const position =
                cell.center.toCartesian();

            x +=
                position.x;

            y +=
                position.y;

            z +=
                position.z;

            count++;
        }

        if (
            count === 0
        ) {
            throw new Error(
                `Merged region '${regionId}' contains no cells.`
            );
        }

        return PlanetMath.fromCartesian({
            x:
                x / count,

            y:
                y / count,

            z:
                z / count
        });
    }

    private countRegionCells(
        mesh: PlanetMesh
    ): Map<number, number> {

        const counts =
            new Map<
                number,
                number
            >();

        for (
            const cell
            of mesh.cells
        ) {
            counts.set(
                cell.regionId,
                (
                    counts.get(
                        cell.regionId
                    ) ?? 0
                ) + 1
            );
        }

        return counts;
    }
}
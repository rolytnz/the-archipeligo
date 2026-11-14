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
    IRegionGrowthService
}
from "./IRegionGrowthService.js";

import type {
    ISeedService
}
from "./ISeedService.js";


interface GrowthCandidate {

    cellId:
        number;

    regionIndex:
        number;

    cost:
        number;
}


class GrowthQueue {

    private readonly candidates:
        GrowthCandidate[] =
        [];

    public get length():
        number {

        return this.candidates.length;
    }

    public push(
        candidate: GrowthCandidate
    ): void {

        this.candidates.push(
            candidate
        );

        this.moveUp(
            this.candidates.length - 1
        );
    }

    public pop():
        GrowthCandidate | undefined {

        const first =
            this.candidates[0];

        const last =
            this.candidates.pop();

        if (
            this.candidates.length > 0 &&
            last
        ) {
            this.candidates[0] =
                last;

            this.moveDown(
                0
            );
        }

        return first;
    }

    private moveUp(
        startIndex: number
    ): void {

        let index =
            startIndex;

        while (
            index > 0
        ) {
            const parentIndex =
                Math.floor(
                    (
                        index - 1
                    ) /
                    2
                );

            const candidate =
                this.candidates[
                    index
                ];

            const parent =
                this.candidates[
                    parentIndex
                ];

            if (
                !candidate ||
                !parent ||
                candidate.cost >=
                    parent.cost
            ) {
                return;
            }

            this.candidates[
                parentIndex
            ] =
                candidate;

            this.candidates[
                index
            ] =
                parent;

            index =
                parentIndex;
        }
    }

    private moveDown(
        startIndex: number
    ): void {

        let index =
            startIndex;

        while (
            true
        ) {
            const leftIndex =
                index * 2 + 1;

            const rightIndex =
                leftIndex + 1;

            let lowestIndex =
                index;

            const left =
                this.candidates[
                    leftIndex
                ];

            const lowest =
                this.candidates[
                    lowestIndex
                ];

            if (
                left &&
                lowest &&
                left.cost <
                    lowest.cost
            ) {
                lowestIndex =
                    leftIndex;
            }

            const right =
                this.candidates[
                    rightIndex
                ];

            const currentLowest =
                this.candidates[
                    lowestIndex
                ];

            if (
                right &&
                currentLowest &&
                right.cost <
                    currentLowest.cost
            ) {
                lowestIndex =
                    rightIndex;
            }

            if (
                lowestIndex ===
                index
            ) {
                return;
            }

            const candidate =
                this.candidates[
                    index
                ];

            const replacement =
                this.candidates[
                    lowestIndex
                ];

            if (
                !candidate ||
                !replacement
            ) {
                return;
            }

            this.candidates[
                index
            ] =
                replacement;

            this.candidates[
                lowestIndex
            ] =
                candidate;

            index =
                lowestIndex;
        }
    }
}


export class RegionGrowthService
    implements IRegionGrowthService {

    public constructor(
        private readonly seedService:
            ISeedService
    ) {}

    public grow(
        planetSeed: bigint,
        regions: Region[],
        mesh: PlanetMesh
    ): void {

        if (
            regions.length === 0
        ) {
            throw new Error(
                "Cannot grow regions without region definitions."
            );
        }

        if (
            mesh.cells.length === 0
        ) {
            throw new Error(
                "Cannot grow regions on an empty mesh."
            );
        }

        const ownership =
            new Int32Array(
                mesh.cells.length
            );

        ownership.fill(
            -1
        );

        const bestRegionIndexes =
            new Int32Array(
                mesh.cells.length
            );

        bestRegionIndexes.fill(
            -1
        );

        const bestCosts =
            new Float64Array(
                mesh.cells.length
            );

        bestCosts.fill(
            Number.POSITIVE_INFINITY
        );

        const growthFactors =
            this.buildGrowthFactors(
                planetSeed,
                regions
            );

        const queue =
            new GrowthQueue();

        const usedSeedCells =
            new Set<number>();

        for (
            let regionIndex = 0;
            regionIndex <
                regions.length;
            regionIndex++
        ) {
            const region =
                regions[
                    regionIndex
                ];

            if (
                !region
            ) {
                continue;
            }

            const seedCellId =
                this.findSeedCell(
                    region,
                    mesh,
                    usedSeedCells
                );

            usedSeedCells.add(
                seedCellId
            );

            bestCosts[
                seedCellId
            ] =
                0;

            bestRegionIndexes[
                seedCellId
            ] =
                regionIndex;

            queue.push({
                cellId:
                    seedCellId,

                regionIndex,

                cost:
                    0
            });
        }

        while (
            queue.length > 0
        ) {
            const candidate =
                queue.pop();

            if (
                !candidate
            ) {
                break;
            }

            if (
                ownership[
                    candidate.cellId
                ] >= 0
            ) {
                continue;
            }

            if (
                candidate.regionIndex !==
                bestRegionIndexes[
                    candidate.cellId
                ]
            ) {
                continue;
            }

            if (
                candidate.cost !==
                bestCosts[
                    candidate.cellId
                ]
            ) {
                continue;
            }

            ownership[
                candidate.cellId
            ] =
                candidate.regionIndex;

            const neighborOffset =
                candidate.cellId * 6;

            for (
                let index = 0;
                index < 6;
                index++
            ) {
                const neighborCellId =
                    mesh.neighbors[
                        neighborOffset +
                        index
                    ] ?? -1;

                if (
                    neighborCellId < 0
                ) {
                    continue;
                }

                if (
                    ownership[
                        neighborCellId
                    ] >= 0
                ) {
                    continue;
                }

                const stepCost =
                    this.calculateStepCost(
                        regions,
                        growthFactors,
                        candidate.regionIndex
                    );

                const totalCost =
                    candidate.cost +
                    stepCost;

                if (
                    totalCost >=
                    bestCosts[
                        neighborCellId
                    ]
                ) {
                    continue;
                }

                bestCosts[
                    neighborCellId
                ] =
                    totalCost;

                bestRegionIndexes[
                    neighborCellId
                ] =
                    candidate.regionIndex;

                queue.push({
                    cellId:
                        neighborCellId,

                    regionIndex:
                        candidate.regionIndex,

                    cost:
                        totalCost
                });
            }
        }

        for (
            let cellId = 0;
            cellId <
                mesh.cells.length;
            cellId++
        ) {
            const regionIndex =
                ownership[
                    cellId
                ];

            const cell =
                mesh.cells[
                    cellId
                ];

            const region =
                regions[
                    regionIndex
                ];

            if (
                !cell ||
                !region
            ) {
                throw new Error(
                    `Region growth failed to assign cell '${cellId}'.`
                );
            }

            cell.regionId =
                region.id;
        }
    }

    private findSeedCell(
        region: Region,
        mesh: PlanetMesh,
        usedSeedCells: Set<number>
    ): number {

        let nearestCellId =
            -1;

        let nearestDistance =
            Number.POSITIVE_INFINITY;

        for (
            let cellId = 0;
            cellId <
                mesh.cells.length;
            cellId++
        ) {
            if (
                usedSeedCells.has(
                    cellId
                )
            ) {
                continue;
            }

            const cell =
                mesh.cells[
                    cellId
                ];

            if (
                !cell
            ) {
                continue;
            }

            const distance =
                PlanetMath.angularDistance(
                    cell.center,
                    region.site
                );

            if (
                distance >=
                nearestDistance
            ) {
                continue;
            }

            nearestDistance =
                distance;

            nearestCellId =
                cellId;
        }

        if (
            nearestCellId < 0
        ) {
            throw new Error(
                `No seed cell found for region '${region.id}'.`
            );
        }

        return nearestCellId;
    }

    private buildGrowthFactors(
        planetSeed: bigint,
        regions: Region[]
    ): number[] {

        const factors:
            number[] =
            [];

        for (
            const region
            of regions
        ) {
            const seed =
                this.seedService.deriveSeed(
                    planetSeed,
                    `region-growth-factor-${region.id}`
                );

            const normalized =
                this.nextNormalized(
                    seed
                );

            factors.push(
                0.75 +
                normalized * 0.5
            );
        }

        return factors;
    }

    private calculateStepCost(
        regions: Region[],
        growthFactors: number[],
        regionIndex: number
    ): number {

        const region =
            regions[
                regionIndex
            ];

        const growthFactor =
            growthFactors[
                regionIndex
            ];

        if (
            !region ||
            growthFactor ===
                undefined
        ) {
            throw new Error(
                `Invalid region growth index '${regionIndex}'.`
            );
        }

        return growthFactor;
    }

    private nextNormalized(
        seed: bigint
    ): number {

        const value =
            Number(
                seed &
                BigInt(
                    0xffffffff
                )
            );

        return (
            value /
            0xffffffff
        );
    }
}
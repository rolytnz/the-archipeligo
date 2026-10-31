import {
    DefaultRegionAdjacencyService,
    DefaultRegionSmoothingService,
    Logger,
    PlanetConstants,
    PlanetMath
}
from "@archipeligo/shared";

import type {
    Planet,
    PlanetMesh,
    PlanetGenerationResult,
    Region
}
from "@archipeligo/shared";

import {
    SeedService,
    PlanetMeshService
}
from "@/services/index.js";

import {
    RegionGenerator
}
from "./RegionGenerator.js";

//
//start
//


export class PlanetGenerator {

    private readonly seedService =
        new SeedService();

    private readonly adjacencyService =
        new DefaultRegionAdjacencyService();

    private readonly smoothingService =
        new DefaultRegionSmoothingService();

    public generate(
            masterSeed?: bigint,
            onProgress?: (
                percent: number,
                phase: string
            ) => void
        ): PlanetGenerationResult {

        const start =
            performance.now();

        onProgress?.(
            5,
            "Generating Seed"
        );

        const effectiveMasterSeed =
            masterSeed ??
            this.seedService.generateMasterSeed();

        const planetSeed =
            this.seedService.planetSeed(
                effectiveMasterSeed
            );

        onProgress?.(
            15,
            "Generating Regions"
        );

        const regionGenerator =
            new RegionGenerator(
                this.seedService
            );

        const regions =
            regionGenerator.generate(
                planetSeed,
                PlanetConstants.RegionCount
            );

        onProgress?.(
            30,
            "Generating Mesh"
        );

        const meshService =
            new PlanetMeshService();

        let mesh =
            meshService.generateMesh(
                PlanetConstants.Subdivisions,
                regions
            );

        for (
            let pass = 0;
            pass <
            PlanetConstants.RegionRelaxationPasses;
            pass++
        ) {

            const percent =
                40 +
                Math.floor(
                    (
                        pass /
                        PlanetConstants
                            .RegionRelaxationPasses
                    ) * 20
                );

            onProgress?.(
                percent,
                `Relaxing Regions (${pass + 1}/${PlanetConstants.RegionRelaxationPasses})`
            );

            this.relaxRegionSites(
                regions,
                mesh
            );

            mesh =
                meshService.generateMesh(
                    PlanetConstants.Subdivisions,
                    regions
                );
        }

        onProgress?.(
            65,
            "Smoothing Regions"
        );

        this.smoothRegions(
            regions,
            mesh
        );

        onProgress?.(
            80,
            "Calculating Statistics"
        );

        this.logRegionStatistics(
            regions,
            mesh
        );

        onProgress?.(
            90,
            "Building Planet"
        );

        const generationTimeMs =
            performance.now() -
            start;

        Logger.info(
            "\nPlanet Generation\n" +
            "-----------------\n" +
            `Seed: ${planetSeed}\n` +
            `Radius: ${PlanetConstants.RadiusKm.toLocaleString()} km\n` +
            `Subdivisions: ${PlanetConstants.Subdivisions}\n` +
            `Regions: ${regions.length.toLocaleString()}\n` +
            `Vertices: ${(mesh.vertices.length / 3).toLocaleString()}\n` +
            `Triangles: ${(mesh.indices.length / 3).toLocaleString()}\n` +
            `Cells: ${mesh.cells.length.toLocaleString()}\n` +
            `Time: ${generationTimeMs.toFixed(2)} ms\n`
        );

        const planet: Planet = {

            id:
                `planet-${planetSeed.toString(16)}`,

            name:
                `Planet ${planetSeed.toString(16)}`,

            seed:
                planetSeed,

            radiusKm:
                PlanetConstants.RadiusKm,

            subdivisions:
                PlanetConstants.Subdivisions,

            regionCount:
                regions.length
        };

        onProgress?.(
            100,
            "Planet Generated"
        );

        return {

            planet,

            regions,

            mesh
        };
    }

    private smoothRegions(
        regions: Region[],
        mesh: PlanetMesh
    ): void {

        const graph =
            this.adjacencyService.build(
                mesh.cells,
                mesh.neighbors
            );

        const passes =
            PlanetConstants
                .RegionSmoothingPasses;

        this.smoothingService.smooth(

            regions,

            graph,

            (
                region: Region
            ) =>
                region.climate.temperature,

            (
                region: Region,
                value: number
            ) => {

                region.climate.temperature =
                    value;
            },

            passes
        );

        this.smoothingService.smooth(

            regions,

            graph,

            (
                region: Region
            ) =>
                region.climate.moisture,

            (
                region: Region,
                value: number
            ) => {

                region.climate.moisture =
                    value;
            },

            passes
        );

        this.smoothingService.smooth(

            regions,

            graph,

            (
                region: Region
            ) =>
                region.geology.volcanism,

            (
                region: Region,
                value: number
            ) => {

                region.geology.volcanism =
                    value;
            },

            passes
        );
    }

    private relaxRegionSites(
        regions: Region[],
        mesh: PlanetMesh
    ): void {

        const accumulators =
            new Map<
                string,
                {
                    x: number;
                    y: number;
                    z: number;
                    count: number;
                }
            >();

        for (
            const region
            of regions
        ) {

            accumulators.set(

                region.id,

                {
                    x: 0,
                    y: 0,
                    z: 0,
                    count: 0
                }
            );
        }

        for (
            const cell
            of mesh.cells
        ) {

            const accumulator =
                accumulators.get(
                    cell.regionId
                );

            if (
                !accumulator
            ) {

                continue;
            }

            const point =
                cell.center
                    .toCartesian();

            accumulator.x +=
                point.x;

            accumulator.y +=
                point.y;

            accumulator.z +=
                point.z;

            accumulator.count++;
        }

        for (
            const region
            of regions
        ) {

            const accumulator =
                accumulators.get(
                    region.id
                );

            if (
                !accumulator ||
                accumulator.count === 0
            ) {

                continue;
            }

        region.site =
            PlanetMath.fromCartesian({

                x:
                    accumulator.x /
                    accumulator.count,

                y:
                    accumulator.y /
                    accumulator.count,

                z:
                    accumulator.z /
                    accumulator.count
            });
        }
    }

    private logRegionStatistics(
        regions: Region[],
        mesh: PlanetMesh
    ): void {

        const regionCounts =
            new Map<
                string,
                number
            >();

        for (
            const region
            of regions
        ) {

            regionCounts.set(
                region.id,
                0
            );
        }

        for (
            const cell
            of mesh.cells
        ) {

            regionCounts.set(

                cell.regionId,

                (
                    regionCounts.get(
                        cell.regionId
                    ) ?? 0
                ) + 1
            );
        }

        const counts =
            [
                ...regionCounts.values()
            ];

        const minimum =
            Math.min(
                ...counts
            );

        const maximum =
            Math.max(
                ...counts
            );

        const average =
            counts.reduce(
                (
                    total,
                    count
                ) =>
                    total + count,
                0
            ) /
            counts.length;

        const variance =
            counts.reduce(
                (
                    total,
                    count
                ) =>
                    total +
                    Math.pow(
                        count - average,
                        2
                    ),
                0
            ) /
            counts.length;

        const standardDeviation =
            Math.sqrt(
                variance
            );

        const coefficientOfVariation =
            (
                standardDeviation /
                average
            ) * 100;

        Logger.info(
            "Region statistics",
            {
                regions:
                    regions.length,

                minimumCells:
                    minimum,

                averageCells:
                    average,

                maximumCells:
                    maximum,

                standardDeviation,

                coefficientOfVariation
            }
        );
    }
}
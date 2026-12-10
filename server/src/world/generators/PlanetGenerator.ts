import {
    DefaultRegionAdjacencyService,
    DefaultRegionSmoothingService,
    Logger,
    PlanetConstants,
    PlanetMath,
    PlanetView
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
    PlanetMeshService,
    RegionBoundarySmoothingService,
    RegionGrowthService,
    RegionMergeService,
    RegionMeshMappingService,
    RegionMeshService,
    RegionNamingService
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
            1,
            "Generating Seed"
        );

        const effectiveMasterSeed =
            masterSeed ??
            this.seedService.generateMasterSeed();

        const planetSeed =
            this.seedService.planetSeed(
                effectiveMasterSeed
            );


        const planetId =
            `planet-${planetSeed.toString(
                16
            )}`;

        onProgress?.(
            1,
            "Generating Proto-Regions"
        );

        const regionGenerator =
            new RegionGenerator(
                this.seedService
            );

        let regions =
            regionGenerator.generate(
                planetSeed,
                PlanetConstants.ProtoRegionCount
            );

        onProgress?.(
            2,
            "Generating Region Mesh"
        );

        //
        // Generate the temporary sd5 mesh used
        // for region calculations.
        //
        const regionMeshService =
            new RegionMeshService();

        let regionMesh =
            regionMeshService.generate(
                PlanetConstants.RegionSubdivisions,
                regions
            );

        Logger.info(
            "Region mesh generated",
            {
                subdivisions:
                    PlanetConstants.RegionSubdivisions,

                cells:
                    regionMesh.cells.length,

                triangles:
                    regionMesh.indices.length /
                    3
            }
        );

        //
        // Relax region sites using the sd5
        // region mesh only.
        //
        for (
            let pass = 0;
            pass <
            PlanetConstants.RegionRelaxationPasses;
            pass++
        ) {

            onProgress?.(
                3 + pass,
                `Relaxing Regions (${pass + 1}/${PlanetConstants.RegionRelaxationPasses})`
            );

            this.relaxRegionSites(
                regions,
                regionMesh
            );

            //
            // Region sites have moved, so rebuild
            // the sd5 Voronoi ownership before
            // the next relaxation pass.
            //
            regionMesh =
                regionMeshService.generate(
                    PlanetConstants.RegionSubdivisions,
                    regions
                );
        }

        onProgress?.(
            3 + PlanetConstants.RegionRelaxationPasses,
            "Growing Regions"
        );

        //
        // Replace the final sd5 Voronoi ownership
        // with connected deterministic growth.
        //
        const regionGrowthService =
            new RegionGrowthService(
                this.seedService
            );

        regionGrowthService.grow(
            planetSeed,
            regions,
            regionMesh
        );

        onProgress?.(
            6,
            "Merging Regions"
        );

        const regionMergeService =
            new RegionMergeService(
                this.seedService
            );

        regions =
            regionMergeService.merge(
                planetSeed,
                regions,
                regionMesh,
                PlanetConstants.RegionCount
            );

        onProgress?.(
            7,
            "Smoothing Region Boundaries"
        );

        const regionBoundarySmoothingService =
            new RegionBoundarySmoothingService();

        regionBoundarySmoothingService.smooth(
            regionMesh,
            PlanetConstants.RegionBoundarySmoothingPasses
        );

        onProgress?.(
            7,
            "Smoothing Regions"
        );

        //
        // Region property smoothing is based
        // on the organic sd5 region topology.
        //
        this.smoothRegions(
            regions,
            regionMesh
        );

        onProgress?.(
            8,
            "Naming Regions"
        );

        const regionNamingService =
            new RegionNamingService(
                this.seedService
            );


        regionNamingService.name(
            planetSeed,
            regions
        );


        /*
        * Capture the completed sd5 strategic
        * planet view before generating the
        * sd8 gameplay mesh.
        */

        const regionVertexCount =
            regionMesh.vertices.length /
            3;


        if (
            !Number.isInteger(
                regionVertexCount
            )
        ) {

            throw new Error(
                "Region mesh vertices do not contain complete XYZ coordinates."
            );
        }


        if (
            regionMesh.cells.length !==
                regionVertexCount
        ) {

            throw new Error(
                `Region mesh has ${regionVertexCount} vertices ` +
                `but ${regionMesh.cells.length} cells.`
            );
        }


        const vertexRegionIds =
            new Uint8Array(
                regionVertexCount
            );


        for (
            let vertexIndex = 0;
            vertexIndex <
                regionVertexCount;
            vertexIndex++
        ) {

            const cell =
                regionMesh.cells[
                    vertexIndex
                ];


            if (
                !cell
            ) {

                throw new Error(
                    `Region mesh cell '${vertexIndex}' was not found.`
                );
            }


            if (
                cell.id !==
                    vertexIndex
            ) {

                throw new Error(
                    `Region mesh cell '${cell.id}' does not match ` +
                    `vertex index '${vertexIndex}'.`
                );
            }


            //
            // Uint8Array silently wraps values
            // outside 0-255 (300 becomes 44),
            // so check before narrowing.
            //
            if (
                !Number.isInteger(
                    cell.regionId
                ) ||
                cell.regionId < 0 ||
                cell.regionId > 255
            ) {

                throw new Error(
                    `Region ID '${cell.regionId}' on vertex ` +
                    `'${vertexIndex}' does not fit in one byte.`
                );
            }


            vertexRegionIds[
                vertexIndex
            ] =
                cell.regionId;
        }


        const planetView =
            new PlanetView(
                planetId,
                new Float32Array(
                    regionMesh.vertices
                ),
                new Uint16Array(
                    regionMesh.indices
                ),
                vertexRegionIds
            );


        Logger.info(
            "Planet view captured",
            {
                planetId:
                    planetView.planetId,

                vertices:
                    planetView.vertexCount,

                triangles:
                    planetView.triangleCount,

                regionMappings:
                    planetView.vertexRegionIds.length
            }
        );

        
        onProgress?.(
            8,
            "Generating Gameplay Mesh"
        );


        //
        // Generate the final sd8 mesh used
        // for rendering and gameplay.
        //
        // At this point sd8 still calculates
        // region ownership from Region.site.
        // RegionMeshMappingService will replace
        // that behaviour in the next stage.
        //
        const meshService =
            new PlanetMeshService();

        const mesh =
            meshService.generateMesh(
                PlanetConstants.Subdivisions,
                regions
            );

        onProgress?.(
            32,
            "Mapping Regions"
        );

        const regionMeshMappingService =
            new RegionMeshMappingService();

        regionMeshMappingService.map(
            regionMesh,
            mesh
        );

        onProgress?.(
            41,
            "Calculating Statistics"
        );

        //
        // Statistics currently describe the
        // final sd8 gameplay mesh.
        //
        this.logRegionStatistics(
            regions,
            mesh
        );

        onProgress?.(
            41,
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
                planetId,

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
            42,
            "Planet Generated"
        );

        return {

            planet,

            regions,

            mesh,

            planetView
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
                region
                    .climate
                    .temperature,

            (
                region: Region,
                value: number
            ) => {

                region
                    .climate
                    .temperature =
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
                region
                    .climate
                    .moisture,

            (
                region: Region,
                value: number
            ) => {

                region
                    .climate
                    .moisture =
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
                region
                    .geology
                    .volcanism,

            (
                region: Region,
                value: number
            ) => {

                region
                    .geology
                    .volcanism =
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
                number,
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
                number,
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
import type {
    Region
}
from "@archipeligo/shared";

import {
    DefaultRegionAdjacencyService,
    DefaultRegionSmoothingService
}
from "@archipeligo/shared";

import type {
    GenerationContext,
    GenerationStage
}
from "@/world/pipeline/index.js";

//
//start
//


export class RegionSmoothingStage
    implements GenerationStage {

    public readonly name =
        "Region Smoothing";

    public execute(
        context: GenerationContext
    ): void {

        const adjacencyService =
            new DefaultRegionAdjacencyService();

        const graph =
            adjacencyService.build(
                context.mesh.cells,
                context.mesh.neighbors
            );

        const smoothingService =
            new DefaultRegionSmoothingService();

        //
        // Temperature
        //

        smoothingService.smooth(

            context.regions,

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

            3
        );

        //
        // Moisture
        //

        smoothingService.smooth(

            context.regions,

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

            3
        );

        //
        // Volcanism
        //

        smoothingService.smooth(

            context.regions,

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

            3
        );
    }
}
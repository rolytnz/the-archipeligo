import type {
    GenerationContext,
    GenerationStage
}
from "@/world/pipeline/index.js";

import {
    Logger
}
from "@archipeligo/shared";

//
//start
//


export class IslandStage
    implements GenerationStage {

    public readonly name =
        "Island Generation";

    public execute(
        context: GenerationContext
    ): void {

        const regionCount =
            context.regions.length;

        const cellCount =
            context.mesh.cells.length;

        Logger.info(

            `Preparing island generation ` +

            `for ${regionCount} regions ` +

            `and ${cellCount} cells.`
        );

        //
        // Future implementation:
        //
        // - Select island seed cells
        // - Grow contiguous landmasses
        // - Assign islandId
        // - Set elevationM
        // - Mark isLand
        //
    }
}
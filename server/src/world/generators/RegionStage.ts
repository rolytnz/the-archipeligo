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


export class RegionStage
    implements GenerationStage {

    public readonly name =
        "Region Generation";

    public execute(
        context: GenerationContext
    ): void {

        const regionCount =
            context.regions.length;

        Logger.info(
            `Planet contains ${regionCount} regions.`
        );
    }
}
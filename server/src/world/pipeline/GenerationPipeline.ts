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

export class GenerationPipeline {

    private readonly stages:
        GenerationStage[] = [];

    public addStage(
        stage: GenerationStage
    ): GenerationPipeline {

        this.stages.push(
            stage
        );

        return this;
    }

    public execute(
        context: GenerationContext
    ): void {

        for (
            const stage
            of this.stages
        ) {

            console.info(
                `Running stage: ${stage.name}`
            );

            stage.execute(
                context
            );
        }
    }
}
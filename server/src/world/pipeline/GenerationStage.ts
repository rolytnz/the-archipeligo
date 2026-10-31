import type {
    GenerationContext
}
from "@/world/pipeline/index.js";

export interface GenerationStage {

    readonly name:
        string;

    execute(
        context: GenerationContext
    ): void;
}
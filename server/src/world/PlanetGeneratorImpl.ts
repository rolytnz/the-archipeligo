import type {
    PlanetGenerationResult
}
from "@archipeligo/shared";

import {
    PlanetGenerator
}
from "./generators/PlanetGenerator.js";

export class PlanetGeneratorImpl {

    public constructor(
        private readonly generator:
            PlanetGenerator
    ) {
    }

    public createPlanet(
        masterSeed: bigint,
        onProgress?: (
            percent: number,
            phase: string
        ) => void
    ): PlanetGenerationResult {

        return this.generator.generate(
            masterSeed,
            onProgress
        );
    }
}
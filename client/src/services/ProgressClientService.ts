import type {
    ProgressState
}
from "@archipeligo/shared";

export class ProgressClientService {

    public async get(
        operationId: string
    ): Promise<ProgressState> {

        const response =
            await fetch(
                `/api/progress/${operationId}`
            );

        if (
            !response.ok
        ) {

            throw new Error(
                `Failed to load progress for operation '${operationId}'.`
            );
        }

        const progress:
            ProgressState =
                await response.json();

        return progress;
    }

    public async list():
        Promise<
            ProgressState[]
        > {

        const response =
            await fetch(
                "/api/progress"
            );

        if (
            !response.ok
        ) {

            throw new Error(
                "Failed to load progress list."
            );
        }

        const progress:
            ProgressState[] =
                await response.json();

        return progress;
    }
}
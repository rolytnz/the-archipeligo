import {
    OperationProgress
}
from "../models/OperationProgress.js";

export class ProgressService {

    private readonly operations =
        new Map<
            string,
            OperationProgress
        >();

    public create(
        operationId: string,
        operationType: string,
        title: string
    ): OperationProgress {

        const operation =
            new OperationProgress(
                operationId,
                operationType,
                title
            );

        this.operations.set(
            operationId,
            operation
        );

        return operation;
    }

    public get(
        operationId: string
    ):
        OperationProgress
        | undefined {

        return this.operations.get(
            operationId
        );
    }

    public remove(
        operationId: string
    ): void {

        this.operations.delete(
            operationId
        );
    }

    public list():
        OperationProgress[] {

        return [
            ...this.operations.values()
        ];
    }
}
export interface ProgressState {

    operationId: string;

    operationType: string;

    title: string;

    phase: string;

    percent: number;

    completed: boolean;

    startedAt: Date;
}
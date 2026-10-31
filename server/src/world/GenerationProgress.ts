// server/src/world/GenerationProgress.ts

export class GenerationProgress {

    private static percent =
        0;

    private static phase =
        "Idle";

    public static set(
        percent: number,
        phase: string
    ): void {

        this.percent =
            percent;

        this.phase =
            phase;
    }

    public static get(): {

        percent: number;

        phase: string;

    } {

        return {

            percent:
                this.percent,

            phase:
                this.phase
        };
    }
}
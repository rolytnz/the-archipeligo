export class CellMap {

    private readonly bits:
        Uint8Array;

    public constructor(
        cellCount: number,
        bits?: Uint8Array
    ) {

        this.bits =
            bits ??
            new Uint8Array(
                Math.ceil(
                    cellCount / 8
                )
            );
    }

    public visit(
        cellId: number
    ): void {

        const byte =
            Math.floor(
                cellId / 8
            );

        const bit =
            cellId % 8;

        this.bits[byte] |=
            1 << bit;
    }

    public hasVisited(
        cellId: number
    ): boolean {

        const byte =
            Math.floor(
                cellId / 8
            );

        const bit =
            cellId % 8;

        return (
            this.bits[byte] &
            (1 << bit)
        ) !== 0;
    }

    public toBytes():
        Uint8Array {

        return this.bits;
    }

    public static fromBytes(
        bytes: Uint8Array,
        cellCount: number
    ): CellMap {

        return new CellMap(
            cellCount,
            bytes
        );
    }
}
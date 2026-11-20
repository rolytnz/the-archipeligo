import type {
    Cell,
    WorldPosition
}
from "@archipeligo/shared";


export class CellLocationService {

    public static find(
        position: WorldPosition,
        currentCell: Cell,
        adjacentCells: readonly Cell[]
    ): Cell {

        let closestCell =
            currentCell;

        let closestDistance =
            position.angularDistanceTo(
                currentCell.center
            );

        for (
            const adjacentCell
            of adjacentCells
        ) {

            const distance =
                position.angularDistanceTo(
                    adjacentCell.center
                );

            if (
                distance <
                closestDistance
            ) {

                closestDistance =
                    distance;

                closestCell =
                    adjacentCell;
            }
        }

        return closestCell;
    }
}
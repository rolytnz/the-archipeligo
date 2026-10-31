import type {
    Cell,
    RegionGraph
}
from "@archipeligo/shared";

import type {
    PlanetMesh
}
from "@archipeligo/shared";

import type {
    RegionAdjacencyService
}
from "./RegionAdjacencyService.js";

export class DefaultRegionAdjacencyService
implements RegionAdjacencyService {

    public build(
        cells: Cell[],
        neighbors: Int32Array
    ): RegionGraph {

        const adjacency =
            new Map<
                string,
                Set<string>
            >();

        for (
            const cell
            of cells
        ) {

            adjacency.set(
                cell.regionId,
                adjacency.get(
                    cell.regionId
                ) ??
                new Set()
            );
        }

        for (
            let cellId = 0;
            cellId < cells.length;
            cellId++
        ) {

            const cell =
                cells[cellId];

            const regionId =
                cell.regionId;

            const offset =
                cellId * 6;

            for (
                let i = 0;
                i < 6;
                i++
            ) {

                const neighborId =
                    neighbors[
                        offset + i
                    ];

                if (
                    neighborId < 0
                ) {

                    continue;
                }

                const neighborRegionId =
                    cells[
                        neighborId
                    ].regionId;

                if (
                    regionId ===
                    neighborRegionId
                ) {

                    continue;
                }

                adjacency
                    .get(
                        regionId
                    )
                    ?.add(
                        neighborRegionId
                    );

                adjacency
                    .get(
                        neighborRegionId
                    )
                    ?.add(
                        regionId
                    );
            }
        }

        return {
            adjacency
        };
    }
}
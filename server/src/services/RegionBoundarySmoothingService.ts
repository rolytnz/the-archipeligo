import type {
    PlanetMesh
}
from "@archipeligo/shared";


import type {
    IRegionBoundarySmoothingService
}
from "./IRegionBoundarySmoothingService.js";



interface RegionChange {


    cellId:
        number;


    regionId:
        number;
}



export class RegionBoundarySmoothingService
    implements IRegionBoundarySmoothingService {


    public smooth(
        mesh: PlanetMesh,
        passes: number
    ): void {


        for (
            let pass = 0;
            pass < passes;
            pass++
        ) {
            this.smoothPass(
                mesh
            );
        }
    }


    private smoothPass(
        mesh: PlanetMesh
    ): void {


        const changes:
            RegionChange[] =
            [];


        for (
            let cellId = 0;
            cellId <
                mesh.cells.length;
            cellId++
        ) {
            const cell =
                mesh.cells[
                    cellId
                ];


            if (
                !cell
            ) {
                continue;
            }


            const neighborRegions =
                new Map<
                    number,
                    number
                >();


            const offset =
                cellId * 6;


            for (
                let index = 0;
                index < 6;
                index++
            ) {
                const neighborCellId =
                    mesh.neighbors[
                        offset + index
                    ] ?? -1;


                if (
                    neighborCellId < 0
                ) {
                    continue;
                }


                const neighbor =
                    mesh.cells[
                        neighborCellId
                    ];


                if (
                    !neighbor
                ) {
                    continue;
                }


                neighborRegions.set(
                    neighbor.regionId,
                    (
                        neighborRegions.get(
                            neighbor.regionId
                        ) ?? 0
                    ) + 1
                );
            }


            let strongestRegionId =
                cell.regionId;


            let strongestCount =
                0;


            for (
                const [
                    regionId,
                    count
                ]
                of neighborRegions
            ) {
                if (
                    regionId ===
                    cell.regionId
                ) {
                    continue;
                }


                if (
                    count >
                    strongestCount
                ) {
                    strongestRegionId =
                        regionId;


                    strongestCount =
                        count;
                }
            }


            //
            // Only remove very strong one-cell
            // protrusions on the first version.
            //
            if (
                strongestCount < 4
            ) {
                continue;
            }


            changes.push({
                cellId,
                regionId:
                    strongestRegionId
            });
        }


        //
        // Apply changes after analysing the
        // complete pass so iteration order
        // cannot affect the result.
        //
        for (
            const change
            of changes
        ) {
            const cell =
                mesh.cells[
                    change.cellId
                ];


            if (
                !cell
            ) {
                continue;
            }


            cell.regionId =
                change.regionId;
        }
    }
}

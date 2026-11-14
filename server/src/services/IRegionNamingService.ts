import type {
    Region
}
from "@archipeligo/shared";


export interface IRegionNamingService {

    name(
        planetSeed: bigint,
        regions: Region[]
    ): void;
}
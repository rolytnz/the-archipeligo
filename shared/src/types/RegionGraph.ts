export interface RegionGraph {

    adjacency:
        Map<
            number,
            Set<number>
        >;
}
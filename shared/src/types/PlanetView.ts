// PlanetView.ts
// CREATED: 2026-12-02 08:35 NZDT

//
// sd5 strategic geometry, decoded from
// APV1. Geometry only: camera, rotation
// and selection live in the client's
// PlanetViewState.
//
export class PlanetView {


    public constructor(


        public readonly planetId:
            string,


        public readonly vertices:
            Float32Array,


        public readonly indices:
            Uint16Array,


        public readonly vertexRegionIds:
            Uint8Array


    ) {


        if (
            vertices.length %
                3 !==
                0
        ) {


            throw new Error(
                "PlanetView vertices must contain complete XYZ coordinates."
            );
        }



        if (
            indices.length %
                3 !==
                0
        ) {


            throw new Error(
                "PlanetView indices must contain complete triangles."
            );
        }



        const vertexCount =
            vertices.length /
            3;



        if (
            vertexRegionIds.length !==
                vertexCount
        ) {


            throw new Error(
                `PlanetView has ${vertexCount} vertices ` +
                `but ${vertexRegionIds.length} Region mappings.`
            );
        }
    }



    public get vertexCount():
        number {


        return this.vertices.length /
            3;
    }



    public get triangleCount():
        number {


        return this.indices.length /
            3;
    }
}

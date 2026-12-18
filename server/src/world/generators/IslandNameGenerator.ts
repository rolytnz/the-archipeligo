// IslandNameGenerator.ts
// Phase 9 M1: Deterministic CVCCVC island names.


import {
    SeedService
}
from "@/services/index.js";


//
//start
//


export class IslandNameGenerator {

    private readonly seedService =
        new SeedService();


    private static readonly Consonants =
        "BCDFGHJKLMNPQRSTVWXYZ";


    private static readonly Vowels =
        "AEIOU";


    //
    // Initial safety list. Extend and version
    // this list before permanent world seeding.
    // Exact matches avoid rejecting harmless
    // substrings in six-letter names.
    //
    private static readonly BlockedNames =
        new Set<string>([
            "FUCKER",
            "BITCHY"
        ]);


    public generate(
        islandSeed: bigint
    ): string {


        for (
            let attempt = 0;
            attempt < 100;
            attempt++
        ) {


            const pattern =
                "CVCCVC";


            let name =
                "";


            for (
                let index = 0;
                index < pattern.length;
                index++
            ) {


                const alphabet =
                    pattern[index] === "C"
                        ? IslandNameGenerator.Consonants
                        : IslandNameGenerator.Vowels;


                const derived =
                    this.seedService.deriveSeed(
                        islandSeed,
                        `island-name-v1:${attempt}:${index}`
                    );


                const letterIndex =
                    Number(
                        derived % BigInt(alphabet.length)
                    );


                name +=
                    alphabet[letterIndex];
            }


            if (
                !IslandNameGenerator.BlockedNames.has(name)
            ) {

                return name[0] +
                    name.substring(1).toLowerCase();
            }
        }


        throw new Error(
            "Could not generate an acceptable island name."
        );
    }
}

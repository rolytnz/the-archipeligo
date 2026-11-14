import type {
    Region
}
from "@archipeligo/shared";

import type {
    IRegionNamingService
}
from "./IRegionNamingService.js";

import type {
    ISeedService
}
from "./ISeedService.js";


type NameTemplate =
    (
        primary: string,
        descriptor: string,
        feature: string
    ) => string;


export class RegionNamingService
    implements IRegionNamingService {

    private static readonly EquatorialLatitude =
        25;

    private static readonly PolarLatitude =
        55;

    private static readonly LowIslandDensity =
        0.33;

    private static readonly HighIslandDensity =
        0.67;

    private static readonly DryMoisture =
        0.35;

    private static readonly WetMoisture =
        0.65;

    private static readonly HighVolcanism =
        0.65;

    private static readonly VolcanicVocabularyChance =
        0.6;

    private static readonly MoistureVocabularyChance =
        0.5;

    private static readonly MaximumNameAttempts =
        256;


    private static readonly EquatorialTerms:
        readonly string[] = [

            "Tropical",
            "Equatorial",
            "Sunward",
            "Warm",
            "Verdant",
            "Sapphire",
            "Azure",
            "Cerulean",
            "Sunlit",
            "Bright",
            "Golden",
            "Radiant",
            "Trade",
            "Calm",
            "Balmy",
            "Luminous",
            "Blue",
            "Green",
            "Sultry",
            "Solar"
        ];


    private static readonly TemperateTerms:
        readonly string[] = [

            "Temperate",
            "Mild",
            "Emerald",
            "Western",
            "Eastern",
            "Midsea",
            "Middle",
            "Outer",
            "Grey",
            "Silver",
            "Windward",
            "Leeward",
            "Oceanic",
            "Maritime",
            "Wayward",
            "Rolling",
            "Broad",
            "Restless",
            "Open",
            "Distant"
        ];


    private static readonly NorthernTerms:
        readonly string[] = [

            "Boreal",
            "Polar",
            "Frozen",
            "Glacial",
            "White",
            "Frostbound",
            "Northern",
            "Icebound",
            "Wintry",
            "Cold",
            "Pale",
            "Snowbound",
            "Frigid",
            "Far",
            "Grey",
            "Silver",
            "Stormbound",
            "Frosted",
            "Icy",
            "Winter"
        ];


    private static readonly SouthernTerms:
        readonly string[] = [

            "Austral",
            "Polar",
            "Frozen",
            "Glacial",
            "White",
            "Frostbound",
            "Southern",
            "Icebound",
            "Wintry",
            "Cold",
            "Pale",
            "Snowbound",
            "Frigid",
            "Far",
            "Grey",
            "Silver",
            "Stormbound",
            "Frosted",
            "Icy",
            "Winter"
        ];


    private static readonly LowIslandDensityTerms:
        readonly string[] = [

            "Deep",
            "Open",
            "Empty",
            "Lonely",
            "Far",
            "Remote",
            "Silent",
            "Abyssal",
            "Distant",
            "Vacant",
            "Boundless",
            "Wide",
            "Quiet",
            "Endless",
            "Outer",
            "Lost",
            "Desolate",
            "Trackless",
            "Vast",
            "Solitary"
        ];


    private static readonly MediumIslandDensityTerms:
        readonly string[] = [

            "Scattered",
            "Broken",
            "Shattered",
            "Wandering",
            "Speckled",
            "Outer",
            "Drifting",
            "Fragmented",
            "Straying",
            "Dispersed",
            "Patchwork",
            "Ragged",
            "Wayward",
            "Straggling",
            "Divided",
            "Spread",
            "Farflung",
            "Roaming",
            "Splintered",
            "Fractured"
        ];


    private static readonly HighIslandDensityTerms:
        readonly string[] = [

            "Crowded",
            "Teeming",
            "Abundant",
            "Tangled",
            "Labyrinthine",
            "Thronged",
            "Dense",
            "Clustered",
            "Gathered",
            "Packed",
            "Prolific",
            "Numerous",
            "Islanded",
            "Reefbound",
            "Intricate",
            "Interwoven",
            "Swarming",
            "Rich",
            "Thick",
            "Boundless"
        ];


    private static readonly DryTerms:
        readonly string[] = [

            "Arid",
            "Burnished",
            "Amber",
            "Parched",
            "Clear",
            "Sunlit",
            "Golden",
            "Dry",
            "Bleached",
            "Bright",
            "Bronze",
            "Copper",
            "Dusty",
            "Sere",
            "Barren",
            "Sunward",
            "Warm",
            "Ochre",
            "Clearwater",
            "Burning"
        ];


    private static readonly WetTerms:
        readonly string[] = [

            "Verdant",
            "Rainbound",
            "Emerald",
            "Misty",
            "Stormwashed",
            "Clouded",
            "Rainy",
            "Drenched",
            "Green",
            "Stormbound",
            "Cloudbound",
            "Mistbound",
            "Rainwashed",
            "Humid",
            "Lush",
            "Drifting",
            "Overcast",
            "Grey",
            "Tempestuous",
            "Rainward"
        ];


    private static readonly VolcanicTerms:
        readonly string[] = [

            "Ember",
            "Ashen",
            "Fire",
            "Burning",
            "Cinder",
            "Black",
            "Smoking",
            "Infernal",
            "Obsidian",
            "Molten",
            "Fiery",
            "Charred",
            "Scorched",
            "Basalt",
            "Ashfall",
            "Emberlit",
            "Smouldering",
            "Volcanic",
            "Cindered",
            "Flame"
        ];


    private static readonly LowDensityFeatures:
        readonly string[] = [

            "Deep",
            "Sea",
            "Reach",
            "Expanse",
            "Waters",
            "Ocean",
            "Basin",
            "Abyss",
            "Trench",
            "Main",
            "Waste",
            "Void",
            "Open",
            "Drift",
            "Horizon",
            "Verge",
            "Span",
            "Frontier",
            "Quarter",
            "Vast"
        ];


    private static readonly MediumDensityFeatures:
        readonly string[] = [

            "Reach",
            "Reaches",
            "Sea",
            "Waters",
            "Passage",
            "Expanse",
            "Channels",
            "Sounds",
            "Crossing",
            "Drift",
            "Basin",
            "Main",
            "Way",
            "Arc",
            "Belt",
            "March",
            "Verge",
            "Frontier",
            "Span",
            "Quarter"
        ];


    private static readonly HighDensityFeatures:
        readonly string[] = [

            "Thousand Isles",
            "Archipelago",
            "Shoals",
            "Isles",
            "Reaches",
            "Chains",
            "Clusters",
            "Keys",
            "Scatter",
            "Maze",
            "Island Sea",
            "Archipelago Sea",
            "Cays",
            "Banks",
            "Atolls",
            "Island Chains",
            "Island Reaches",
            "Reeflands",
            "Island Belt",
            "Shallows"
        ];


    private static readonly Templates:
        readonly NameTemplate[] = [

            //
            // Two-part names.
            //

            (
                primary: string,
                _descriptor: string,
                feature: string
            ): string =>
                `${primary} ${feature}`,

            (
                primary: string,
                _descriptor: string,
                feature: string
            ): string =>
                `The ${primary} ${feature}`,

            (
                _primary: string,
                descriptor: string,
                feature: string
            ): string =>
                `${descriptor} ${feature}`,

            (
                _primary: string,
                descriptor: string,
                feature: string
            ): string =>
                `The ${descriptor} ${feature}`,

            (
                primary: string,
                _descriptor: string,
                feature: string
            ): string =>
                `${primary} ${feature}`,

            (
                _primary: string,
                descriptor: string,
                feature: string
            ): string =>
                `${descriptor} ${feature}`,

            //
            // Three-part names.
            //

            (
                primary: string,
                descriptor: string,
                feature: string
            ): string =>
                `${primary} ${descriptor} ${feature}`,

            (
                primary: string,
                descriptor: string,
                feature: string
            ): string =>
                `The ${primary} ${descriptor} ${feature}`
        ];


    public constructor(
        private readonly seedService:
            ISeedService
    ) {}


    public name(
        planetSeed: bigint,
        regions: Region[]
    ): void {

        const usedNames =
            new Set<string>();

        for (
            let regionIndex = 0;
            regionIndex <
                regions.length;
            regionIndex++
        ) {
            const region =
                regions[
                    regionIndex
                ];

            if (
                !region
            ) {
                continue;
            }

            region.name =
                this.generateUniqueName(
                    planetSeed,
                    region,
                    regionIndex,
                    usedNames
                );

            usedNames.add(
                region.name
            );
        }
    }


    private generateUniqueName(
        planetSeed: bigint,
        region: Region,
        regionIndex: number,
        usedNames: Set<string>
    ): string {

        for (
            let attempt = 0;
            attempt <
                RegionNamingService
                    .MaximumNameAttempts;
            attempt++
        ) {
            const candidate =
                this.generateCandidate(
                    planetSeed,
                    region,
                    regionIndex,
                    attempt
                );

            if (
                !usedNames.has(
                    candidate
                )
            ) {
                return candidate;
            }
        }

        let suffix =
            2;

        const baseName =
            this.generateCandidate(
                planetSeed,
                region,
                regionIndex,
                0
            );

        let candidate =
            `${baseName} ${suffix}`;

        while (
            usedNames.has(
                candidate
            )
        ) {
            suffix++;

            candidate =
                `${baseName} ${suffix}`;
        }

        return candidate;
    }


    private generateCandidate(
        planetSeed: bigint,
        region: Region,
        regionIndex: number,
        attempt: number
    ): string {

        const baseDomain =
            `region-name-${regionIndex}-attempt-${attempt}`;

        const latitudeTerms =
            this.getLatitudeTerms(
                region
            );

        const descriptorTerms =
            this.getDescriptorTerms(
                planetSeed,
                region,
                baseDomain
            );

        const featureTerms =
            this.getFeatureTerms(
                region
            );

        const primary =
            this.select(
                planetSeed,
                `${baseDomain}-primary`,
                latitudeTerms
            );

        const descriptor =
            this.select(
                planetSeed,
                `${baseDomain}-descriptor`,
                descriptorTerms
            );

        const feature =
            this.select(
                planetSeed,
                `${baseDomain}-feature`,
                featureTerms
            );

        const template =
            this.select(
                planetSeed,
                `${baseDomain}-template`,
                RegionNamingService.Templates
            );

        return template(
            primary,
            descriptor,
            feature
        );
    }


    private getLatitudeTerms(
        region: Region
    ): readonly string[] {

        const latitude =
            region.site.elevation;

        const absoluteLatitude =
            Math.abs(
                latitude
            );

        if (
            absoluteLatitude <=
            RegionNamingService
                .EquatorialLatitude
        ) {
            return RegionNamingService
                .EquatorialTerms;
        }

        if (
            absoluteLatitude <
            RegionNamingService
                .PolarLatitude
        ) {
            return RegionNamingService
                .TemperateTerms;
        }

        if (
            latitude >= 0
        ) {
            return RegionNamingService
                .NorthernTerms;
        }

        return RegionNamingService
            .SouthernTerms;
    }


    private getDescriptorTerms(
        planetSeed: bigint,
        region: Region,
        domain: string
    ): readonly string[] {

        const terms:
            string[] = [
                ...this.getIslandDensityDescriptors(
                    region
                )
            ];

        if (
            region.geology.volcanism >=
            RegionNamingService
                .HighVolcanism &&
            this.shouldUseVocabulary(
                planetSeed,
                `${domain}-volcanism`,
                RegionNamingService
                    .VolcanicVocabularyChance
            )
        ) {
            terms.push(
                ...RegionNamingService
                    .VolcanicTerms
            );
        }

        if (
            this.shouldUseVocabulary(
                planetSeed,
                `${domain}-moisture`,
                RegionNamingService
                    .MoistureVocabularyChance
            )
        ) {
            terms.push(
                ...this.getMoistureTerms(
                    region
                )
            );
        }

        return terms;
    }


    private getIslandDensityDescriptors(
        region: Region
    ): readonly string[] {

        const density =
            region.geology.islandDensity;

        if (
            density <=
            RegionNamingService
                .LowIslandDensity
        ) {
            return RegionNamingService
                .LowIslandDensityTerms;
        }

        if (
            density >=
            RegionNamingService
                .HighIslandDensity
        ) {
            return RegionNamingService
                .HighIslandDensityTerms;
        }

        return RegionNamingService
            .MediumIslandDensityTerms;
    }


    private getMoistureTerms(
        region: Region
    ): readonly string[] {

        const moisture =
            region.climate.moisture;

        if (
            moisture <=
            RegionNamingService
                .DryMoisture
        ) {
            return RegionNamingService
                .DryTerms;
        }

        if (
            moisture >=
            RegionNamingService
                .WetMoisture
        ) {
            return RegionNamingService
                .WetTerms;
        }

        return [];
    }


    private getFeatureTerms(
        region: Region
    ): readonly string[] {

        const density =
            region.geology.islandDensity;

        if (
            density <=
            RegionNamingService
                .LowIslandDensity
        ) {
            return RegionNamingService
                .LowDensityFeatures;
        }

        if (
            density >=
            RegionNamingService
                .HighIslandDensity
        ) {
            return RegionNamingService
                .HighDensityFeatures;
        }

        return RegionNamingService
            .MediumDensityFeatures;
    }


    private shouldUseVocabulary(
        planetSeed: bigint,
        domain: string,
        probability: number
    ): boolean {

        const seed =
            this.seedService.deriveSeed(
                planetSeed,
                domain
            );

        return (
            this.nextNormalized(
                seed
            ) <
            probability
        );
    }


    private select<T>(
        planetSeed: bigint,
        domain: string,
        values: readonly T[]
    ): T {

        if (
            values.length === 0
        ) {
            throw new Error(
                `Cannot select a region name value from an empty collection for '${domain}'.`
            );
        }

        const seed =
            this.seedService.deriveSeed(
                planetSeed,
                domain
            );

        const normalized =
            this.nextNormalized(
                seed
            );

        const index =
            Math.min(
                values.length - 1,
                Math.floor(
                    normalized *
                    values.length
                )
            );

        const value =
            values[
                index
            ];

        if (
            value ===
            undefined
        ) {
            throw new Error(
                `Region name selection failed for '${domain}'.`
            );
        }

        return value;
    }


    private nextNormalized(
        seed: bigint
    ): number {

        const value =
            Number(
                seed &
                BigInt(
                    0xffffffff
                )
            );

        return (
            value /
            0xffffffff
        );
    }
}
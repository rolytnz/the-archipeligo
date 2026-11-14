import {
    en
}
from "./en.js";

import {
    mi
}
from "./mi.js";

export type Language =
    "en" |
    "mi";

    type TranslationValue =
    string |
    TranslationGroup;


interface TranslationGroup {

    readonly [
        key: string
    ]:
        TranslationValue;
}


export class LocalizationService {

    private static language:
        Language =
        "en";

    private static readonly languages:
        Record<
            Language,
            TranslationGroup
        > = {

            en,

            mi
        };


    public static get currentLanguage():
        Language {

        return this.language;
    }


    public static setLanguage(
        language: Language
    ): void {

        this.language =
            language;
    }


    public static text(
        key: string
    ): string {

        const translation =
            this.resolve(
                this.languages[
                    this.language
                ],
                key
            );

        if (
            translation
        ) {
            return translation;
        }

        const fallback =
            this.resolve(
                this.languages.en,
                key
            );

        if (
            fallback
        ) {
            return fallback;
        }

        return key;
    }


    public static format(
        key: string,
        values:
            Record<
                string,
                string | number
            >
    ): string {

        let text =
            this.text(
                key
            );

        for (
            const [
                name,
                value
            ]
            of Object.entries(
                values
            )
        ) {
            text =
                text.replaceAll(
                    `{${name}}`,
                    String(
                        value
                    )
                );
        }

        return text;
    }


    private static resolve(
        translations: TranslationGroup,
        key: string
    ): string | null {

        const parts =
            key.split(
                "."
            );

        let value:
            TranslationValue =
            translations;

        for (
            const part
            of parts
        ) {
            if (
                typeof value ===
                "string"
            ) {
                return null;
            }

            const next:
                TranslationValue | undefined =
                    value[
                        part
                    ];

            if (
                next ===
                undefined
            ) {
                return null;
            }

            value =
                next;
        }

        return typeof value ===
            "string"
                ? value
                : null;
    }
}
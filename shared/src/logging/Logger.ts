import {
    LogLevel
}
from "./LogLevel.js";


export class Logger {

    private static level =
        LogLevel.Info;

    public static setLevel(
        level: LogLevel
    ): void {

        this.level =
            level;
    }

    public static isEnabled(
        level: LogLevel
    ): boolean {

        return this.level <=
            level;
    }

    private static timestamp():
        string {

        const now =
            new Date();

        return now
            .toISOString()
            .substring(
                11,
                23
            );
    }

    public static trace(
        message: unknown,
        ...args: unknown[]
    ): void {

        if (
            this.level <=
            LogLevel.Trace
        ) {

            console.debug(
                `${this.timestamp()} [TRACE] ${message}`,
                ...args
            );
        }
    }

    public static debug(
        message: unknown,
        ...args: unknown[]
    ): void {

        if (
            this.level <=
            LogLevel.Debug
        ) {

            console.debug(
                `${this.timestamp()} [DEBUG] ${message}`,
                ...args
            );
        }
    }

    public static info(
        message: unknown,
        ...args: unknown[]
    ): void {

        if (
            this.level <=
            LogLevel.Info
        ) {

            console.info(
                `${this.timestamp()} [INFO] ${message}`,
                ...args
            );
        }
    }

    public static warn(
        message: unknown,
        ...args: unknown[]
    ): void {

        if (
            this.level <=
            LogLevel.Warn
        ) {

            console.warn(
                `${this.timestamp()} [WARN] ${message}`,
                ...args
            );
        }
    }

    public static error(
        message: unknown,
        ...args: unknown[]
    ): void {

        if (
            this.level <=
            LogLevel.Error
        ) {

            console.error(
                `${this.timestamp()} [ERROR] ${message}`,
                ...args
            );
        }
    }
}
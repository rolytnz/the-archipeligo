import { Pool }
from "pg";

import {
    Logger
}
from "@archipeligo/shared";

const pool =
    new Pool({

        host:
            "localhost",

        port:
            5432,

        database:
            "archipeligo",

        user:
            "postgres",

        password:
            "ER1Jse2pKM%Is9y!"
    });

const result =
    await pool.query(
        "select now()"
    );

Logger.debug(
    result.rows[0]
);

await pool.end();
import {
    defineConfig
}
from "vite";

import path
from "node:path";

import {
    fileURLToPath
}
from "node:url";

const __filename =
    fileURLToPath(
        import.meta.url
    );

const __dirname =
    path.dirname(
        __filename
    );

export default defineConfig({

    resolve: {

        preserveSymlinks:
            true,

        alias: {

            "@":
                path.resolve(
                    __dirname,
                    "src"
                )
        }
    },

    optimizeDeps: {

        exclude: [

            "@babylonjs/core",

            "@babylonjs/gui"
        ]
    },

    server: {

        proxy: {

            "/api": {

                target:
                    "http://localhost:3000",

                changeOrigin:
                    true
            }
        }
    }
});
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from "fs";

export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),

        {
            name: "prepare-extension",

            closeBundle() {
                const dist = resolve(__dirname, "dist");

                const devtoolsSource = resolve(
                    dist,
                    "src/devtools.html"
                );

                const panelSource = resolve(
                    dist,
                    "src/panel.html"
                );

                const devtoolsDestination = resolve(
                    dist,
                    "devtools.html"
                );

                const panelDestination = resolve(
                    dist,
                    "panel.html"
                );

                if (existsSync(devtoolsSource)) {
                    copyFileSync(
                        devtoolsSource,
                        devtoolsDestination
                    );
                }

                if (existsSync(panelSource)) {
                    copyFileSync(
                        panelSource,
                        panelDestination
                    );
                }

                // manifest.json copy
                copyFileSync(
                    resolve(__dirname, "manifest.json"),
                    resolve(dist, "manifest.json")
                );

                const storeAssets = resolve(
                    __dirname,
                    "store-assets"
                );

                if (existsSync(storeAssets)) {
                    cpSync(
                        storeAssets,
                        resolve(dist, "store-assets"),
                        { recursive: true }
                    );
                }

                // Remove unnecessary src directory
                const srcDirectory = resolve(
                    dist,
                    "src"
                );

                if (existsSync(srcDirectory)) {
                    rmSync(srcDirectory, {
                        recursive: true,
                        force: true
                    });
                }
            }
        }
    ],

    build: {
        outDir: "dist",
        emptyOutDir: true,

        rollupOptions: {
            input: {
                background: resolve(
                    __dirname,
                    "src/background/index.js"
                ),

                devtools: resolve(
                    __dirname,
                    "src/devtools.html"
                ),

                panel: resolve(
                    __dirname,
                    "src/panel.html"
                )
            },

            output: {
                entryFileNames: "[name].js",
                assetFileNames: "assets/[name]-[hash][extname]"
            }
        }
    }
});
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const source = path.join(__dirname, "..", "src", "assets", "icon.svg");
const outputDirectory = path.join(__dirname, "..", "store-assets");
const sizes = [16, 32, 48, 128];

async function generate() {
    fs.mkdirSync(outputDirectory, { recursive: true });

    await Promise.all(
        sizes.map((size) =>
            sharp(source)
                .resize(size, size)
                .png()
                .toFile(path.join(outputDirectory, `icon-${size}.png`))
        )
    );

    await sharp(path.join(__dirname, "..", "src", "assets", "promo.svg"))
        .png()
        .toFile(path.join(outputDirectory, "promo-1400x560.png"));

    for (const name of ["screenshot-events", "screenshot-security"]) {
        await sharp(path.join(__dirname, "..", "src", "assets", `${name}.svg`))
            .png()
            .toFile(path.join(outputDirectory, `${name}.png`));
    }

    console.log("Generated Chrome Web Store icons and promo image.");
}

generate().catch((error) => {
    console.error("Failed to generate store assets:", error.message);
    process.exit(1);
});
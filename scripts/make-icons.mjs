// Makes the app icons from src/app/icon.svg. Run with: node scripts/make-icons.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync(new URL("../src/app/icon.svg", import.meta.url));
const out = (name) => new URL(`../public/icons/${name}`, import.meta.url).pathname;

/** The mark centred on a solid square. `scale` is how much of the square the mark fills. */
async function icon(size, scale, name, background = "#ffffff") {
  const inner = Math.round(size * scale);
  const mark = await sharp(svg, { density: 300 }).resize(inner, inner, { fit: "contain", background }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background } })
    .composite([{ input: mark, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toFile(out(name));
  console.log("wrote", name, `${size}x${size}`);
}

await icon(192, 1, "icon-192.png");
await icon(512, 1, "icon-512.png");
// Android crops maskable icons to a shape, so the mark stays inside the central safe zone
await icon(512, 0.62, "icon-maskable-512.png");
// iPhone rounds the corners itself and wants no transparency
await icon(180, 0.82, "apple-touch-icon.png");

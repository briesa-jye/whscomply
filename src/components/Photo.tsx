import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";

const EXTS = ["jpg", "jpeg", "webp", "png", "avif"];

/** Looks in public/photos for `name.<ext>` at build time. */
function find(name: string) {
  for (const ext of EXTS) {
    const file = `${name}.${ext}`;
    if (existsSync(path.join(process.cwd(), "public", "photos", file)))
      return `/photos/${file}`;
  }
  return null;
}

/**
 * A real photo from public/photos, filled to its box. Until the file is added
 * it shows a quiet tinted panel (with the expected file name in development
 * only), so the layout is always right and nothing broken ever ships.
 */
export function Photo({
  name,
  alt,
  className = "",
  priority = false,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  position = "center",
}: {
  name: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  position?: string;
}) {
  const src = find(name);
  return (
    <div
      className={`relative overflow-hidden bg-[linear-gradient(140deg,oklch(0.27_0.03_255),oklch(0.4_0.05_60))] ${className}`}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          className="object-cover"
          style={{ objectPosition: position }}
        />
      ) : (
        process.env.NODE_ENV !== "production" && (
          <span className="absolute inset-0 flex items-center justify-center p-4 text-center font-mono text-xs text-white/60">
            Add public/photos/{name}.jpg
          </span>
        )
      )}
    </div>
  );
}

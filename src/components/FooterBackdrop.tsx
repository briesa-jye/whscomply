/** Soft contour lines in light orange, like a survey map of the land. Pure shapes, nothing culturally borrowed. */
function ring(cx: number, cy: number, r: number, seed: number) {
  const pts: string[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob =
      1 +
      0.09 * Math.sin(a * 3 + seed) +
      0.05 * Math.sin(a * 5 + seed * 2.3) +
      0.03 * Math.sin(a * 8 + seed * 0.7);
    const x = cx + Math.cos(a) * r * wob * 1.35;
    const y = cy + Math.sin(a) * r * wob * 0.7;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ") + "Z";
}

export function FooterBackdrop() {
  const centres: [number, number, number][] = [
    [260, 330, 1.2],
    [1050, 260, 4.1],
  ];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1400 520"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full [mask-image:linear-gradient(to_bottom,transparent,#000_35%)]"
    >
      <g fill="none" stroke="var(--accent)" strokeWidth="1.1">
        {centres.map(([cx, cy, seed]) =>
          Array.from({ length: 16 }, (_, i) => (
            <path
              key={`${cx}-${i}`}
              d={ring(cx, cy, 26 + i * 30, seed + i * 0.12)}
              opacity={0.34 - i * 0.015}
            />
          )),
        )}
      </g>
    </svg>
  );
}

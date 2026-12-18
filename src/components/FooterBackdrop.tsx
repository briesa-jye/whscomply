/**
 * A halftone dot field in light orange: dots on a plain grid that swell and
 * shrink in slow diagonal waves. A print-style gradient, deliberately not
 * borrowed from any cultural art.
 */
const STEP = 26;
const COLS = 56;
const ROWS = 22;

export function FooterBackdrop() {
  const dots: { x: number; y: number; r: number }[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * STEP + (row % 2 ? STEP / 2 : 0);
      const y = row * STEP;
      const wave =
        0.5 +
        0.5 * Math.sin(x * 0.011 + y * 0.016) * Math.cos(x * 0.006 - y * 0.012);
      const fade = Math.min(1, row / 8); // clearer towards the top
      const r = 1 + wave * 5.2 * fade;
      if (r > 1.2) dots.push({ x, y, r: Math.round(r * 10) / 10 });
    }
  }
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${COLS * STEP} ${ROWS * STEP}`}
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.28] [mask-image:linear-gradient(to_bottom,transparent,#000_45%)]"
    >
      <g fill="var(--accent)">
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} />
        ))}
      </g>
    </svg>
  );
}

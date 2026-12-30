/** The two shapes of the mark in the browser tab, taken from app/icon.svg. */
const MARK = [
  "M 636.09 921.38 L 773.3 1154.73 L 910.68 921.38 L 576.54 354.07 L 242.57 921.38 L 562.56 921.38 L 498.87 812.99 L 538.57 755.87 Z",
  "M 779.51 580.86 L 980.06 921.38 L 1257.42 921.38 L 918.27 345.27 Z",
];

/** What is on screen while a workspace, portal or profile is fetched: a light running round the mark. */
export function LoadingLogo({ label }: { label: string }) {
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center">
      <svg aria-hidden viewBox="180 285 1140 930" className="w-32 overflow-visible text-accent" fill="none" strokeLinejoin="round" strokeLinecap="round">
        {MARK.map((d) => (
          <g key={d}>
            <path d={d} stroke="currentColor" strokeWidth={24} className="opacity-25" />
            <path d={d} pathLength={1} stroke="currentColor" strokeWidth={34} className="loading-trace" />
          </g>
        ))}
      </svg>
      <span className="sr-only">{label}</span>
    </div>
  );
}

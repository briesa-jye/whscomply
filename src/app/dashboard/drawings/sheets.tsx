import type { Drawing, DrawingRev } from "@/lib/data";
import { fmtDate } from "@/lib/format";

export const SHEET_W = 1100;
export const SHEET_H = 780;
/** how many sheet units are one metre on the generated plans */
export const UNITS_PER_M = 25.3;

const INK = "#161616";
const GRID = "#9a9a9a";
const font = "Helvetica, Arial, sans-serif";

/** a scalloped revision cloud around a box */
function cloud(x: number, y: number, w: number, h: number) {
  const r = 9;
  const pts: string[] = [];
  const side = (x1: number, y1: number, x2: number, y2: number) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(2, Math.round(len / (r * 1.7)));
    for (let i = 1; i <= n; i++) pts.push(`A${r},${r} 0 0 1 ${x1 + ((x2 - x1) * i) / n},${y1 + ((y2 - y1) * i) / n}`);
  };
  side(x, y, x + w, y);
  side(x + w, y, x + w, y + h);
  side(x + w, y + h, x, y + h);
  side(x, y + h, x, y);
  return `M${x},${y} ${pts.join(" ")}`;
}

const Bubble = ({ x, y, t }: { x: number; y: number; t: string }) => (
  <g>
    <circle cx={x} cy={y} r="12" fill="#fff" stroke={INK} strokeWidth="1.2" />
    <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={INK} fontFamily={font}>{t}</text>
  </g>
);

/** a dimension line with ticks and a label */
const Dim = ({ x1, y1, x2, y2, label, off = 0 }: { x1: number; y1: number; x2: number; y2: number; label: string; off?: number }) => {
  const horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <g stroke={INK} strokeWidth="0.8" fill="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <line x1={x1 - 3} y1={y1 + 3} x2={x1 + 3} y2={y1 - 3} strokeWidth="1.4" />
      <line x1={x2 - 3} y1={y2 + 3} x2={x2 + 3} y2={y2 - 3} strokeWidth="1.4" />
      <text x={horiz ? mx : mx - 5 + off} y={horiz ? my - 4 + off : my} textAnchor="middle" fontSize="8.5" fill={INK} stroke="none" fontFamily={font} transform={horiz ? undefined : `rotate(-90 ${mx - 5 + off} ${my})`}>{label}</text>
    </g>
  );
};

function Frame({ d, rev, project, scaleText }: { d: Drawing; rev: DrawingRev; project: string; scaleText: string }) {
  const tx = SHEET_W - 360;
  const ty = SHEET_H - 150;
  const revs = d.revisions.slice(0, 4);
  return (
    <g fontFamily={font} fill={INK}>
      <rect x="14" y="14" width={SHEET_W - 28} height={SHEET_H - 28} fill="none" stroke={INK} strokeWidth="2.2" />
      <rect x="20" y="20" width={SHEET_W - 40} height={SHEET_H - 40} fill="none" stroke={INK} strokeWidth="0.8" />
      {/* margin ticks */}
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i} stroke={INK} strokeWidth="0.8">
          <line x1={20 + ((SHEET_W - 40) / 10) * (i + 0.5)} y1="14" x2={20 + ((SHEET_W - 40) / 10) * (i + 0.5)} y2="20" />
          <line x1={20 + ((SHEET_W - 40) / 10) * (i + 0.5)} y1={SHEET_H - 20} x2={20 + ((SHEET_W - 40) / 10) * (i + 0.5)} y2={SHEET_H - 14} />
        </g>
      ))}
      {/* title block */}
      <g>
        <rect x={tx} y={ty} width="340" height="130" fill="#fff" stroke={INK} strokeWidth="1.4" />
        <line x1={tx} y1={ty + 38} x2={tx + 340} y2={ty + 38} stroke={INK} strokeWidth="0.8" />
        <line x1={tx} y1={ty + 76} x2={tx + 340} y2={ty + 76} stroke={INK} strokeWidth="0.8" />
        <line x1={tx + 230} y1={ty + 76} x2={tx + 230} y2={ty + 130} stroke={INK} strokeWidth="0.8" />
        <text x={tx + 10} y={ty + 14} fontSize="7" letterSpacing="1" fill="#666">PROJECT</text>
        <text x={tx + 10} y={ty + 30} fontSize="12" fontWeight="700">{project.slice(0, 34)}</text>
        <text x={tx + 10} y={ty + 52} fontSize="7" letterSpacing="1" fill="#666">DRAWING</text>
        <text x={tx + 10} y={ty + 68} fontSize="12" fontWeight="700">{d.title.slice(0, 36)}</text>
        <text x={tx + 10} y={ty + 90} fontSize="7" letterSpacing="1" fill="#666">NUMBER</text>
        <text x={tx + 10} y={ty + 112} fontSize="20" fontWeight="800">{d.number}</text>
        <text x={tx + 240} y={ty + 90} fontSize="7" letterSpacing="1" fill="#666">REVISION</text>
        <text x={tx + 240} y={ty + 114} fontSize="24" fontWeight="800">{rev.rev}</text>
        <text x={tx + 285} y={ty + 90} fontSize="7" letterSpacing="1" fill="#666">SCALE</text>
        <text x={tx + 285} y={ty + 104} fontSize="8.5">{scaleText}</text>
        <text x={tx + 285} y={ty + 118} fontSize="8.5">{d.discipline}</text>
      </g>
      {/* revision table */}
      <g>
        <rect x={tx} y={ty - 12 - revs.length * 14 - 18} width="340" height={revs.length * 14 + 18} fill="#fff" stroke={INK} strokeWidth="0.8" />
        <text x={tx + 6} y={ty - 12 - revs.length * 14 - 6} fontSize="7" letterSpacing="1" fill="#666">REV   DATE            DESCRIPTION</text>
        {revs.map((r, i) => (
          <text key={r.rev + r.date} x={tx + 6} y={ty - 12 - (revs.length - i - 1) * 14 - 4} fontSize="8.5" fontWeight={i === 0 ? 700 : 400}>
            {`${r.rev}      ${fmtDate(r.date)}      ${r.note.slice(0, 34)}`}
          </text>
        ))}
      </g>
      {/* north arrow and scale bar */}
      <g transform={`translate(${SHEET_W - 70} 74)`}>
        <circle r="22" fill="#fff" stroke={INK} strokeWidth="1" />
        <path d="M0,-18 L7,10 L0,5 L-7,10 Z" fill={INK} />
        <text y="-26" textAnchor="middle" fontSize="10" fontWeight="700">N</text>
      </g>
      <g transform={`translate(40 ${SHEET_H - 46})`} fontSize="8">
        {[0, 1, 2, 3].map((i) => <rect key={i} x={i * 30} y="0" width="30" height="5" fill={i % 2 ? "#fff" : INK} stroke={INK} strokeWidth="0.8" />)}
        <text x="0" y="16">0</text><text x="30" y="16">1</text><text x="60" y="16">2</text><text x="90" y="16">3</text><text x="118" y="16">4 m</text>
      </g>
    </g>
  );
}

/** the revision mark: a cloud with a numbered triangle, only on the current revision of a sheet that has been revised */
function RevMark({ d, rev, box }: { d: Drawing; rev: DrawingRev; box: [number, number, number, number] }) {
  if (d.revisions[0] !== rev || d.revisions.length < 2) return null;
  const [x, y, w, h] = box;
  return (
    <g>
      <path d={cloud(x, y, w, h)} fill="none" stroke="#d6322b" strokeWidth="1.6" />
      <path d={`M${x + w + 6},${y - 16} l12,20 h-24 z`} fill="#fff" stroke="#d6322b" strokeWidth="1.2" />
      <text x={x + w + 6} y={y + 1} textAnchor="middle" fontSize="9" fontWeight="700" fill="#d6322b" fontFamily={font}>{rev.rev}</text>
    </g>
  );
}

function Structural({ d, rev }: { d: Drawing; rev: DrawingRev }) {
  const cols = ["A", "B", "C", "D", "E"];
  const rows = ["1", "2", "3", "4"];
  const gx = (i: number) => 175 + i * 190;
  const gy = (j: number) => 195 + j * 135;
  return (
    <g fontFamily={font}>
      <defs>
        <pattern id="rebar" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#2b5fa8" strokeWidth="0.7" /></pattern>
        <pattern id="rebar2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#2b5fa8" strokeWidth="0.45" /></pattern>
      </defs>
      <rect x={gx(0) - 40} y={gy(0) - 45} width={gx(4) - gx(0) + 80} height={gy(3) - gy(0) + 90} fill="#f4f6f8" stroke={INK} strokeWidth="2.4" />
      {/* grid lines */}
      <g stroke={GRID} strokeWidth="0.8" strokeDasharray="14 3 2 3">
        {cols.map((_, i) => <line key={i} x1={gx(i)} y1={gy(0) - 62} x2={gx(i)} y2={gy(3) + 60} />)}
        {rows.map((_, j) => <line key={j} x1={gx(0) - 60} y1={gy(j)} x2={gx(4) + 60} y2={gy(j)} />)}
      </g>
      {/* reinforced zones */}
      <rect x={gx(2) + 12} y={gy(0) + 12} width={gx(3) - gx(2) - 24} height={gy(1) - gy(0) - 24} fill="url(#rebar)" stroke="#2b5fa8" strokeWidth="0.8" />
      <rect x={gx(2) + 12} y={gy(0) + 12} width={gx(3) - gx(2) - 24} height={gy(1) - gy(0) - 24} fill="url(#rebar2)" />
      <rect x={gx(3) + 12} y={gy(2) + 12} width={gx(4) - gx(3) - 24} height={gy(3) - gy(2) - 24} fill="url(#rebar)" stroke="#2b5fa8" strokeWidth="0.8" />
      <rect x={gx(0) + 12} y={gy(1) + 12} width={gx(1) - gx(0) - 24} height={gy(2) - gy(1) - 24} fill="url(#rebar)" stroke="#2b5fa8" strokeWidth="0.8" />
      {/* beams */}
      <g stroke="#444" strokeWidth="1" strokeDasharray="7 3">
        {rows.map((_, j) => <line key={j} x1={gx(0)} y1={gy(j) - 7} x2={gx(4)} y2={gy(j) - 7} />)}
        {rows.map((_, j) => <line key={`b${j}`} x1={gx(0)} y1={gy(j) + 7} x2={gx(4)} y2={gy(j) + 7} />)}
        {cols.map((_, i) => <line key={`c${i}`} x1={gx(i) - 7} y1={gy(0)} x2={gx(i) - 7} y2={gy(3)} />)}
        {cols.map((_, i) => <line key={`d${i}`} x1={gx(i) + 7} y1={gy(0)} x2={gx(i) + 7} y2={gy(3)} />)}
      </g>
      {/* stair void */}
      <rect x={gx(1) + 40} y={gy(1) + 28} width="96" height="80" fill="#fff" stroke={INK} strokeWidth="1.6" />
      <line x1={gx(1) + 40} y1={gy(1) + 28} x2={gx(1) + 136} y2={gy(1) + 108} stroke={INK} strokeWidth="0.8" />
      <line x1={gx(1) + 136} y1={gy(1) + 28} x2={gx(1) + 40} y2={gy(1) + 108} stroke={INK} strokeWidth="0.8" />
      <text x={gx(1) + 88} y={gy(1) + 72} textAnchor="middle" fontSize="8" fill={INK} stroke="#fff" strokeWidth="3" paintOrder="stroke">STAIR VOID</text>
      {/* columns */}
      {cols.flatMap((_, i) => rows.map((__, j) => <rect key={`${i}${j}`} x={gx(i) - 8} y={gy(j) - 8} width="16" height="16" fill={INK} />))}
      {/* leaders */}
      <g stroke={INK} strokeWidth="0.8" fill="none">
        <polyline points={`${gx(2) + 90},${gy(0) + 50} ${gx(2) + 130},${gy(0) - 48} ${gx(2) + 230},${gy(0) - 48}`} />
        <polyline points={`${gx(0) + 80},${gy(1) + 70} ${gx(0) + 60},${gy(3) + 54} ${gx(0) - 20},${gy(3) + 54}`} />
      </g>
      <text x={gx(2) + 234} y={gy(0) - 51} fontSize="9" fill={INK}>N16-200 T&amp;B EW</text>
      <text x={gx(2) + 234} y={gy(0) - 40} fontSize="8" fill="#555">200 SLAB, 32 MPa</text>
      <text x={gx(0) - 16} y={gy(3) + 57} fontSize="9" fill={INK} textAnchor="end">N12-250 TOP</text>
      {d.revisions[0] === rev && <text x={gx(1) + 88} y={gy(1) + 122} textAnchor="middle" fontSize="8.5" fill={INK}>EDGE DETAIL, SEE S-401</text>}
      {/* bubbles */}
      {cols.map((c, i) => <Bubble key={c} x={gx(i)} y={gy(0) - 76} t={c} />)}
      {rows.map((r, j) => <Bubble key={r} x={gx(0) - 76} y={gy(j)} t={r} />)}
      {/* dimension chains */}
      {cols.slice(0, -1).map((_, i) => <Dim key={i} x1={gx(i)} y1={gy(0) - 98} x2={gx(i + 1)} y2={gy(0) - 98} label="6300" />)}
      <Dim x1={gx(0)} y1={gy(0) - 114} x2={gx(4)} y2={gy(0) - 114} label="25 200" />
      {rows.slice(0, -1).map((_, j) => <Dim key={j} x1={gx(0) - 98} y1={gy(j)} x2={gx(0) - 98} y2={gy(j + 1)} label="4500" />)}
      {/* level marker */}
      <g transform={`translate(${gx(4) + 70} ${gy(2)})`}>
        <path d="M0,0 l14,-14 l14,14 z" fill="#fff" stroke={INK} strokeWidth="1" />
        <text x="34" y="-3" fontSize="8.5" fill={INK}>RL 12.450</text>
        <text x="34" y="8" fontSize="7.5" fill="#666">TOP OF SLAB</text>
      </g>
      <RevMark d={d} rev={rev} box={[gx(1) + 24, gy(1) + 10, 128, 112]} />
      <text x="40" y="44" fontSize="13" fontWeight="700" fill={INK} letterSpacing="0.5">{d.title.toUpperCase()}</text>
      <text x="40" y="58" fontSize="8.5" fill="#555">SCALE 1:100 AT A1</text>
    </g>
  );
}

function Plan({ d, rev, tint, bare }: { d: Drawing; rev: DrawingRev; tint?: string; bare?: boolean }) {
  const x0 = 150, y0 = 170, x1 = 950, y1 = 590;
  const door = (x: number, y: number, r: number, dir: 0 | 1 | 2 | 3) => {
    const e: Record<number, string> = { 0: `M${x},${y} h${r} a${r},${r} 0 0 1 ${-r},${r} z`, 1: `M${x},${y} v${r} a${r},${r} 0 0 0 ${r},${-r} z`, 2: `M${x},${y} h${-r} a${r},${r} 0 0 0 ${r},${-r} z`, 3: `M${x},${y} v${-r} a${r},${r} 0 0 1 ${-r},${r} z` };
    return <path d={e[dir]} fill="#fff" stroke={INK} strokeWidth="0.8" />;
  };
  return (
    <g fontFamily={font}>
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={tint ?? "#f6f4ef"} />
      {/* floor tiles in wet areas */}
      <rect x={x0 + 4} y={y0 + 4} width="170" height="130" fill="#e7ebee" />
      <g stroke="#cdd3d8" strokeWidth="0.6">{Array.from({ length: 8 }, (_, i) => <line key={i} x1={x0 + 4 + i * 22} y1={y0 + 4} x2={x0 + 4 + i * 22} y2={y0 + 134} />)}{Array.from({ length: 6 }, (_, j) => <line key={j} x1={x0 + 4} y1={y0 + 4 + j * 22} x2={x0 + 174} y2={y0 + 4 + j * 22} />)}</g>
      {/* internal walls */}
      <g stroke={INK} strokeWidth="5" strokeLinecap="square">
        <line x1="330" y1={y0} x2="330" y2="330" />
        <line x1="330" y1="330" x2="330" y2="400" strokeDasharray="0" />
        <line x1={x0} y1="305" x2="330" y2="305" />
        <line x1="620" y1={y0} x2="620" y2="300" />
        <line x1="620" y1="372" x2="620" y2="590" />
        <line x1="620" y1="372" x2="950" y2="372" />
        <line x1="330" y1="372" x2="520" y2="372" />
        <line x1="760" y1="372" x2="760" y2="590" />
      </g>
      {/* external walls */}
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke={INK} strokeWidth="9" />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke="#fff" strokeWidth="2.5" />
      {/* openings */}
      <g>
        {[[250, y0], [470, y0], [760, y0], [330, y1], [560, y1], [880, y1]].map(([x, y], i) => (
          <g key={i}><rect x={x - 28} y={y - 5} width="56" height="10" fill="#fff" stroke={INK} strokeWidth="1" /><line x1={x - 28} y1={y} x2={x + 28} y2={y} stroke={INK} strokeWidth="0.8" /></g>
        ))}
        <rect x={x0 - 5} y="470" width="10" height="64" fill="#fff" stroke={INK} strokeWidth="1" />
        <rect x={x1 - 5} y="250" width="10" height="70" fill="#fff" stroke={INK} strokeWidth="1" />
        {door(330, 345, 30, 1)}{door(620, 310, 28, 0)}{door(620, 490, 28, 1)}{door(760, 520, 26, 2)}{door(x0 + 120, 305, 26, 3)}
        <rect x="528" y="365" width="56" height="14" fill="#fff" />
      </g>
      {/* fixtures */}
      <g stroke={INK} strokeWidth="0.9" fill="#fff">
        <rect x={x0 + 14} y={y0 + 14} width="52" height="26" rx="4" /><circle cx={x0 + 98} cy={y0 + 38} r="12" /><rect x={x0 + 130} y={y0 + 16} width="34" height="22" />
        <rect x="350" y="190" width="180" height="26" /><rect x="350" y="190" width="26" height="110" /><circle cx="470" cy="203" r="7" /><circle cx="500" cy="203" r="7" />
        <rect x="650" y="190" width="110" height="80" rx="3" /><rect x="640" y="200" width="8" height="26" /><rect x="640" y="236" width="8" height="26" />
        <rect x="660" y="420" width="70" height="46" rx="3" /><rect x="780" y="190" width="150" height="88" rx="3" /><rect x="800" y="395" width="120" height="70" rx="3" />
      </g>
      {/* stair */}
      <g stroke={INK} strokeWidth="0.8" fill="#fff">
        <rect x="350" y="420" width="132" height="148" />
        {Array.from({ length: 11 }, (_, i) => <line key={i} x1="350" y1={432 + i * 12} x2="482" y2={432 + i * 12} />)}
        <path d="M416,568 V426 M410,436 L416,424 L422,436" fill="none" strokeWidth="1.2" />
      </g>
      {/* room tags */}
      <g fontSize="10" fontWeight="700" fill={INK} textAnchor="middle">
        <text x="240" y="252">BATH</text><text x="240" y="264" fontSize="8" fontWeight="400" fill="#555">5.8 m²</text>
        <text x="475" y="270">KITCHEN</text><text x="475" y="282" fontSize="8" fontWeight="400" fill="#555">14.2 m²</text>
        <text x="690" y="320" >LIVING</text><text x="690" y="332" fontSize="8" fontWeight="400" fill="#555">31.6 m²</text>
        <text x="855" y="330">BEDROOM 1</text><text x="855" y="342" fontSize="8" fontWeight="400" fill="#555">16.4 m²</text>
        <text x="440" y="400" >HALL</text>
        <text x="690" y="545">BEDROOM 2</text><text x="690" y="557" fontSize="8" fontWeight="400" fill="#555">12.8 m²</text>
        <text x="855" y="545">BEDROOM 3</text><text x="855" y="557" fontSize="8" fontWeight="400" fill="#555">12.1 m²</text>
        <text x="240" y="540">STUDY</text>
      </g>
      {!bare && (
        <>
          <Dim x1={x0} y1={y0 - 28} x2={330} y2={y0 - 28} label="5 400" />
          <Dim x1={330} y1={y0 - 28} x2={620} y2={y0 - 28} label="9 700" />
          <Dim x1={620} y1={y0 - 28} x2={x1} y2={y0 - 28} label="11 000" />
          <Dim x1={x0} y1={y0 - 46} x2={x1} y2={y0 - 46} label="26 300" />
          <Dim x1={x0 - 30} y1={y0} x2={x0 - 30} y2={y1} label="14 000" off={-6} />
          <text x="40" y="44" fontSize="13" fontWeight="700" fill={INK} letterSpacing="0.5">{d.title.toUpperCase()}</text>
          <text x="40" y="58" fontSize="8.5" fill="#555">SCALE 1:100 AT A1</text>
          <RevMark d={d} rev={rev} box={[340, 400, 156, 178]} />
        </>
      )}
    </g>
  );
}

function Civil({ d, rev }: { d: Drawing; rev: DrawingRev }) {
  const pits: [number, number, string][] = [[300, 260, "P1"], [470, 330, "P2"], [640, 380, "P3"], [790, 470, "P4"], [930, 540, "HW1"]];
  return (
    <g fontFamily={font}>
      <defs>
        <pattern id="turf" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.7" fill="#9bb38a" /><circle cx="9" cy="9" r="0.7" fill="#9bb38a" /></pattern>
      </defs>
      <polygon points="120,150 980,150 1010,560 700,610 130,560" fill="#f7f8f4" stroke={INK} strokeWidth="1.6" strokeDasharray="14 4 2 4" />
      <polygon points="120,150 980,150 1010,560 700,610 130,560" fill="url(#turf)" opacity="0.7" />
      {/* contours */}
      <g fill="none" stroke="#a79a82" strokeWidth="0.9">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M120,${190 + i * 56} C320,${160 + i * 60} 520,${250 + i * 50} 720,${215 + i * 54} S980,${200 + i * 52} 1010,${210 + i * 52}`} strokeWidth={i % 2 ? 0.7 : 1.2} />)}
      </g>
      <g fontSize="7.5" fill="#8a7d65">{[0, 2, 4, 6].map((i) => <text key={i} x={236 + i * 4} y={188 + i * 56 + (i % 2) * 2} stroke="#f7f8f4" strokeWidth="3" paintOrder="stroke">{`RL ${(24 - i * 0.5).toFixed(1)}`}</text>)}</g>
      {/* building footprint */}
      <rect x="360" y="190" width="260" height="110" fill="#e4e1da" stroke={INK} strokeWidth="1.6" />
      <text x="490" y="250" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>STAGE 2 BUILDING</text>
      {/* roads */}
      <path d="M0,610 C300,640 600,640 760,610 S1000,590 1100,600" fill="none" stroke="#bdbdbd" strokeWidth="26" />
      <path d="M0,610 C300,640 600,640 760,610 S1000,590 1100,600" fill="none" stroke="#fff" strokeWidth="1" strokeDasharray="12 10" />
      <text x="170" y="676" fontSize="9" fill="#777" letterSpacing="2">QUARRY ROAD</text>
      {/* stormwater */}
      <polyline points={pits.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#1f6fb2" strokeWidth="3" />
      <g fill="#1f6fb2">{[[385, 295], [555, 355], [715, 425], [860, 505]].map(([x, y], i) => <path key={i} d={`M${x},${y} l-12,-3 l3,12 z`} />)}</g>
      {pits.map(([x, y, t]) => (
        <g key={t}><circle cx={x} cy={y} r="10" fill="#fff" stroke="#1f6fb2" strokeWidth="2" /><line x1={x - 7} y1={y - 7} x2={x + 7} y2={y + 7} stroke="#1f6fb2" strokeWidth="1" /><line x1={x + 7} y1={y - 7} x2={x - 7} y2={y + 7} stroke="#1f6fb2" strokeWidth="1" /><text x={x + 14} y={y - 12} fontSize="9" fontWeight="700" fill="#17527f">{t}</text></g>
      ))}
      <g fontSize="8" fill="#17527f"><text x="320" y="300" transform="rotate(26 320 300)">Ø300 RCP @ 1.0%</text><text x="505" y="372" transform="rotate(20 505 372)">Ø375 RCP @ 0.8%</text><text x="680" y="446" transform="rotate(33 680 446)">Ø450 RCP @ 0.8%</text></g>
      {/* levels and legend */}
      <g transform="translate(820 190)" fontSize="8.5" fill={INK}>
        <rect width="190" height="112" fill="#fff" stroke={INK} strokeWidth="1" />
        <text x="10" y="18" fontWeight="700" fontSize="9">LEGEND</text>
        <line x1="10" y1="34" x2="48" y2="34" stroke="#1f6fb2" strokeWidth="3" /><text x="58" y="37">Stormwater pipe</text>
        <circle cx="29" cy="54" r="8" fill="#fff" stroke="#1f6fb2" strokeWidth="2" /><text x="58" y="57">Pit or headwall</text>
        <line x1="10" y1="76" x2="48" y2="76" stroke="#a79a82" /><text x="58" y="79">Existing contour</text>
        <line x1="10" y1="96" x2="48" y2="96" stroke={INK} strokeDasharray="8 3" /><text x="58" y="99">Site boundary</text>
      </g>
      <text x="40" y="44" fontSize="13" fontWeight="700" fill={INK} letterSpacing="0.5">{d.title.toUpperCase()}</text>
      <text x="40" y="58" fontSize="8.5" fill="#555">SCALE 1:200 AT A1</text>
      <RevMark d={d} rev={rev} box={[430, 300, 240, 120]} />
    </g>
  );
}

const SERVICE: Record<string, { c: string; label: string }> = {
  Electrical: { c: "#c98a00", label: "CABLE TRAY AND CONDUIT" },
  Hydraulic: { c: "#1f6fb2", label: "WATER AND SEWER" },
  Mechanical: { c: "#2f8a4f", label: "DUCTWORK" },
  Fire: { c: "#c63028", label: "SPRINKLER MAINS" },
  Landscape: { c: "#4a8a3a", label: "PLANTING" },
};

function Services({ d, rev }: { d: Drawing; rev: DrawingRev }) {
  const s = SERVICE[d.discipline] ?? { c: "#555", label: "SERVICES" };
  return (
    <g>
      <g opacity="0.3"><Plan d={d} rev={rev} tint="#fafafa" bare /></g>
      <g fill="none" stroke={s.c} strokeWidth="2.4" strokeLinecap="round">
        <polyline points="175,200 175,280 600,280 600,420 940,420" />
        <polyline points="330,280 330,540 600,540" />
        <polyline points="800,420 800,230 940,230" strokeDasharray="10 4" />
        <polyline points="450,280 450,200" />
      </g>
      <g fill="#fff" stroke={s.c} strokeWidth="1.6">
        {[[175, 200], [330, 420], [600, 280], [600, 540], [800, 230], [940, 420], [450, 200], [740, 420]].map(([x, y], i) => d.discipline === "Landscape" ? <circle key={i} cx={x} cy={y} r="14" fill={`${s.c}55`} /> : <rect key={i} x={x - 6} y={y - 6} width="12" height="12" transform={`rotate(45 ${x} ${y})`} />)}
      </g>
      <g fontFamily={font} fontSize="8.5" fill={s.c} fontWeight="700"><text x="620" y="272">{s.label}</text><text x="345" y="520">BRANCH TO LEVEL 3</text></g>
      <text x="40" y="44" fontSize="13" fontWeight="700" fill={INK} fontFamily={font} letterSpacing="0.5">{d.title.toUpperCase()}</text>
      <text x="40" y="58" fontSize="8.5" fill="#555" fontFamily={font}>{d.discipline.toUpperCase()} · SCALE 1:100 AT A1</text>
    </g>
  );
}

/** A drawn sheet for a drawing that has no picture stored, in the style of its discipline, so the viewer always has something real to mark. */
export function GeneratedSheet({ d, rev, project }: { d: Drawing; rev: DrawingRev; project: string }) {
  const scaleText = d.discipline === "Civil" ? "1:200 @ A1" : "1:100 @ A1";
  const body =
    d.discipline === "Structural" ? <Structural d={d} rev={rev} /> : d.discipline === "Architectural" ? <Plan d={d} rev={rev} /> : d.discipline === "Civil" ? <Civil d={d} rev={rev} /> : <Services d={d} rev={rev} />;
  return (
    <svg viewBox={`0 0 ${SHEET_W} ${SHEET_H}`} className="block h-full w-full select-none bg-white" aria-label={`${d.number} ${d.title}, revision ${rev.rev}`} style={{ userSelect: "none" }}>
      <rect width={SHEET_W} height={SHEET_H} fill="#fff" />
      <g transform="translate(22 12) scale(0.84)">{body}</g>
      <Frame d={d} rev={rev} project={project} scaleText={scaleText} />
    </svg>
  );
}

/**
 * Paper diorama backdrop: cut-paper hills in layers with parallax. Each layer
 * is a wide repeating SVG strip; the parent sets --cam (camera px) and each
 * layer scrolls at its own rate. Pure decoration, hidden from assistive tech.
 */
function hills(width: number, height: number, base: number, amp: number, bumps: number, seed: number): string {
  let d = `M0 ${height} L0 ${base}`;
  const step = width / bumps;
  for (let i = 0; i < bumps; i++) {
    const x0 = i * step;
    const h = amp * (0.6 + 0.4 * Math.abs(Math.sin(seed + i * 1.7)));
    d += ` C${x0 + step * 0.25} ${base - h}, ${x0 + step * 0.75} ${base - h}, ${x0 + step} ${base}`;
  }
  return `${d} L${width} ${height} Z`;
}

const W = 1200;

function Layer({ rate, color, edge, base, amp, bumps, seed, extra }: {
  rate: number; color: string; edge: string; base: number; amp: number; bumps: number; seed: number; extra?: React.ReactNode;
}) {
  const d = hills(W, 400, base, amp, bumps, seed);
  return (
    <div className="kl-layer" style={{ ["--rate" as string]: rate }}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox={`0 0 ${W} 400`} preserveAspectRatio="none" style={{ left: `${i * 100}%` }}>
          <path d={d} fill={edge} transform="translate(0 4)" />
          <path d={d} fill={color} />
          {extra}
        </svg>
      ))}
    </div>
  );
}

function Tree({ x, y, s = 1, c = "#7fb39a" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-6" width="6" height="22" fill="#b98f6a" />
      <path d="M0 -60 L22 -6 L-22 -6 Z" fill={c} />
      <path d="M0 -60 L22 -6 L0 -6 Z" fill="rgba(0,0,0,.08)" />
    </g>
  );
}

export function Backdrop() {
  return (
    <div className="kl-backdrop" aria-hidden="true">
      <div className="kl-sun" />
      <div className="kl-cloud kl-cloud-1" />
      <div className="kl-cloud kl-cloud-2" />
      <div className="kl-cloud kl-cloud-3" />
      <Layer rate={0.08} color="#dfe9e4" edge="#cddcd5" base={210} amp={70} bumps={3} seed={1} />
      <Layer rate={0.18} color="#c6ddd0" edge="#b1cebe" base={250} amp={55} bumps={4} seed={2}
        extra={<><Tree x={180} y={232} s={0.8} c="#9cc4ad" /><Tree x={760} y={238} s={0.7} c="#9cc4ad" /></>} />
      <Layer rate={0.35} color="#a9cdb8" edge="#91bba3" base={290} amp={40} bumps={5} seed={3}
        extra={<><Tree x={90} y={282} /><Tree x={130} y={286} s={0.8} /><Tree x={620} y={284} s={0.9} /><Tree x={1010} y={280} /></>} />
    </div>
  );
}

import type { ReactNode } from "react";
import type { ToolArtId } from "@/shared/lib/store/types";

/**
 * Our own drawing of each kind of tool.
 *
 * Makers' photos belong to the makers, and Amazon's may only be shown live through its own service, so the shelf uses
 * drawings we made: the kind of tool, in the maker's color, with no logo and no model details. The page says so.
 */

const INK = "#1c1917";
const DARK = "#292524";
const MID = "#57534e";
const STEEL = "url(#ta-steel)";
const COPPER = "url(#ta-copper)";
const LCD = "#cfd8c0";
const BRASS = "url(#ta-brass)";
const RED = "#b91c1c";
const BLUE = "#1d4ed8";

type Tone = { readonly body: string; readonly shade: string };
const TONES: Record<string, Tone> = {
  Fieldpiece: { body: "#f5c518", shade: "#d9a406" },
  Fluke: { body: "#f2b61c", shade: "#cf940b" },
  "Klein Tools": { body: "#ea6a1f", shade: "#c2500f" },
  Testo: { body: "#3f3f46", shade: "#27272a" },
  NAVAC: { body: "#1f6fb2", shade: "#155489" },
  "Yellow Jacket": { body: "#f4c20d", shade: "#d3a106" },
  Appion: { body: "#7a8791", shade: "#5b6770" },
  INFICON: { body: "#2f6f8f", shade: "#1f536d" },
  "Master Lock": { body: "#c81e1e", shade: "#991b1b" },
  RIDGID: { body: "#d9381e", shade: "#b02a14" },
  Knipex: { body: "#c81e1e", shade: "#991b1b" },
  DEWALT: { body: "#f7c21a", shade: "#d6a206" },
  "Veto Pro Pac": { body: "#3b3a37", shade: "#262522" },
};

const lcd = (x: number, y: number, w: number, h: number, text: string, size = 13) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="3" fill={LCD} stroke={INK} strokeOpacity=".5" />
    <text x={x + w - 5} y={y + h / 2 + size * 0.36} textAnchor="end" fontFamily="ui-monospace, monospace" fontWeight="700" fontSize={size} fill={INK}>
      {text}
    </text>
  </>
);

const lead = (d: string, color: string, w = 3) => <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" />;

const ART: Record<ToolArtId, (t: Tone) => ReactNode> = {
  clampmeter: (t) => (
    <>
      <path d="M96 76C74 58 78 20 116 16c10-1 14 3 13 9-1 5-5 6-11 7-20 3-24 22-10 34z" fill={DARK} />
      <path d="M144 76c22-18 20-54-10-60-6-1-9 3-8 8 1 5 4 6 9 9 14 9 14 24-2 33z" fill={DARK} />
      <path d="M126 14l6 2-2 10-6-1z" fill={t.shade} />
      <rect x="88" y="70" width="64" height="116" rx="13" fill={t.body} />
      <path d="M88 150h64v23a13 13 0 0 1-13 13h-38a13 13 0 0 1-13-13z" fill={t.shade} />
      <rect x="94" y="77" width="52" height="102" rx="9" fill={DARK} />
      {lcd(99, 83, 42, 22, "24.6", 14)}
      <circle cx="120" cy="131" r="17" fill="#3f3b38" stroke={t.body} strokeWidth="2" />
      <rect x="117" y="116" width="6" height="30" rx="3" fill={t.body} />
      <circle cx="109" cy="166" r="4.5" fill={INK} stroke="#a8a29e" strokeWidth="1.5" />
      <circle cx="131" cy="166" r="4.5" fill={RED} stroke="#fca5a5" strokeWidth="1.5" />
      {lead("M109 170c-2 20-34 18-44 4s-24-14-28-44", INK)}
      {lead("M131 170c2 20 34 18 44 4s24-14 28-44", RED)}
      <path d="M33 92l8 0 0 38-8 0z" fill={INK} />
      <path d="M36 74h2v18h-2z" fill={STEEL} />
      <path d="M199 92h8v38h-8z" fill={RED} />
      <path d="M202 74h2v18h-2z" fill={STEEL} />
    </>
  ),
  ncv: (t) => (
    <g transform="rotate(38 120 100)">
      <path d="M113 8h14l5 28h-24z" fill="#f5f5f4" stroke="#a8a29e" />
      <circle cx="120" cy="28" r="5" fill="#ef4444" opacity=".85" />
      <rect x="106" y="34" width="28" height="132" rx="8" fill={t.body} />
      <rect x="110" y="52" width="20" height="62" rx="7" fill={DARK} />
      <circle cx="120" cy="66" r="6" fill="#22c55e" />
      <circle cx="120" cy="86" r="5" fill="#a8a29e" />
      <path d="M106 150h28v14a10 10 0 0 1-10 10h-8a10 10 0 0 1-10-10z" fill={DARK} />
      <path d="M134 116h6v54c0 4-6 4-6 0z" fill={STEEL} />
    </g>
  ),
  prover: (t) => (
    <>
      <path d="M96 24c0-12 48-12 48 0v14H96z" fill="none" stroke={DARK} strokeWidth="7" />
      <rect x="76" y="34" width="88" height="140" rx="14" fill={t.body} />
      <rect x="84" y="44" width="72" height="120" rx="9" fill={DARK} />
      <circle cx="120" cy="66" r="7" fill="#22c55e" />
      <circle cx="120" cy="66" r="13" fill="#22c55e" opacity=".22" />
      <text x="120" y="100" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fafaf9" fontFamily="ui-sans-serif, system-ui">240 V</text>
      <circle cx="104" cy="134" r="11" fill={INK} stroke="#a8a29e" strokeWidth="2.5" />
      <circle cx="136" cy="134" r="11" fill={RED} stroke="#fca5a5" strokeWidth="2.5" />
      <circle cx="104" cy="134" r="4" fill="#78716c" />
      <circle cx="136" cy="134" r="4" fill="#7f1d1d" />
    </>
  ),
  lockout: (t) => (
    <>
      <path d="M84 82V56a26 26 0 0 1 52 0v26" fill="none" stroke={STEEL} strokeWidth="11" />
      <rect x="70" y="80" width="80" height="84" rx="10" fill={t.body} />
      <path d="M70 140h80v14a10 10 0 0 1-10 10H80a10 10 0 0 1-10-10z" fill={t.shade} />
      <circle cx="110" cy="114" r="8" fill={INK} />
      <path d="M107 116h6l3 18h-12z" fill={INK} />
      <path d="M136 58c14-6 20 4 26 12" fill="none" stroke={MID} strokeWidth="2.5" />
      <g transform="rotate(12 180 112)">
        <rect x="154" y="66" width="56" height="92" rx="5" fill="#fafaf9" stroke="#a8a29e" />
        <circle cx="182" cy="75" r="4" fill="#d6d3d1" stroke="#78716c" />
        <rect x="158" y="84" width="48" height="19" rx="2" fill={RED} />
        <text x="182" y="98" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" fontFamily="ui-sans-serif, system-ui">DANGER</text>
        <text x="182" y="116" textAnchor="middle" fontSize="8" fontWeight="700" fill={INK} fontFamily="ui-sans-serif, system-ui">DO NOT</text>
        <text x="182" y="126" textAnchor="middle" fontSize="8" fontWeight="700" fill={INK} fontFamily="ui-sans-serif, system-ui">OPERATE</text>
        <path d="M162 138h40M162 147h40" stroke="#a8a29e" strokeWidth="1.5" />
      </g>
      <rect x="22" y="106" width="34" height="50" rx="5" fill={t.body} />
      <rect x="32" y="96" width="14" height="22" rx="3" fill={INK} />
      <circle cx="39" cy="142" r="5" fill="#fafaf9" />
    </>
  ),
  manifold: (t) => (
    <>
      <path d="M112 16h16v14h-16z" fill="none" stroke={STEEL} strokeWidth="5" />
      <rect x="70" y="26" width="100" height="102" rx="13" fill={t.body} />
      <rect x="78" y="34" width="84" height="66" rx="6" fill="#0c1a24" />
      <text x="85" y="52" fontSize="9" fill="#7dd3fc" fontFamily="ui-sans-serif, system-ui">LOW</text>
      <text x="155" y="52" textAnchor="end" fontSize="9" fill="#fca5a5" fontFamily="ui-sans-serif, system-ui">HIGH</text>
      <text x="85" y="70" fontSize="16" fontWeight="700" fill="#e0f2fe" fontFamily="ui-monospace, monospace">118</text>
      <text x="155" y="70" textAnchor="end" fontSize="16" fontWeight="700" fill="#fee2e2" fontFamily="ui-monospace, monospace">340</text>
      <text x="85" y="90" fontSize="9" fill="#a7f3d0" fontFamily="ui-sans-serif, system-ui">SH 11</text>
      <text x="155" y="90" textAnchor="end" fontSize="9" fill="#a7f3d0" fontFamily="ui-sans-serif, system-ui">SC 10</text>
      {[94, 107, 120, 133, 146].map((x) => <circle key={x} cx={x} cy="113" r="4" fill="#a8a29e" />)}
      <rect x="62" y="126" width="116" height="20" rx="5" fill={STEEL} />
      <circle cx="56" cy="136" r="13" fill={BLUE} /><circle cx="56" cy="136" r="5" fill="#1e3a8a" />
      <circle cx="184" cy="136" r="13" fill={RED} /><circle cx="184" cy="136" r="5" fill="#7f1d1d" />
      <path d="M86 146h10v10H86zM115 146h10v10h-10zM144 146h10v10h-10z" fill={BRASS} />
      {lead("M91 156c0 24-40 6-58 30", BLUE, 6)}
      {lead("M120 156v32", "#eab308", 6)}
      {lead("M149 156c0 24 40 6 58 30", RED, 6)}
    </>
  ),
  pipeclamp: (t) => (
    <>
      <rect x="14" y="136" width="212" height="24" rx="4" fill={COPPER} />
      <path d="M14 141h212" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
      <path d="M100 124c-4-14 6-24 6-24l-28-74c-4-9 8-14 13-6l33 72z" fill={t.body} />
      <path d="M140 124c4-14-6-24-6-24l28-74c4-9-8-14-13-6l-33 72z" fill={t.shade} />
      <path d="M96 118h48c10 10 10 40 2 52h-12c6-12 4-28-2-36h-24c-6 8-8 24-2 36H94c-8-12-8-42 2-52z" fill={DARK} />
      <circle cx="120" cy="102" r="7" fill={STEEL} stroke={INK} />
      <path d="M84 30l22 58M156 30l-22 58" stroke={INK} strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" />
      {lead("M150 34c30-22 60 0 58 40-1 24-14 28-12 50", INK, 3.5)}
    </>
  ),
  micron: (t) => (
    <>
      <rect x="80" y="22" width="80" height="108" rx="15" fill={t.body} />
      <rect x="88" y="31" width="64" height="90" rx="9" fill={DARK} />
      {lcd(94, 38, 52, 32, "350", 19)}
      <text x="120" y="84" textAnchor="middle" fontSize="8.5" fill="#d6d3d1" fontFamily="ui-sans-serif, system-ui">MICRONS</text>
      <circle cx="106" cy="102" r="7" fill="#78716c" /><circle cx="134" cy="102" r="7" fill={t.body} />
      <rect x="110" y="130" width="20" height="14" fill={STEEL} />
      <path d="M104 144h32v14h-32z" fill={BRASS} /><path d="M112 144v14M120 144v14M128 144v14" stroke="#7c5a17" strokeOpacity=".6" />
      <rect x="112" y="158" width="16" height="26" rx="2" fill={COPPER} />
    </>
  ),
  coretool: (t) => (
    <g transform="rotate(-16 120 100)">
      <path d="M8 92h22v18H8z" fill={DARK} /><path d="M12 92v18M17 92v18M22 92v18" stroke="#a8a29e" strokeOpacity=".6" />
      <rect x="30" y="97" width="64" height="8" fill={STEEL} />
      <rect x="90" y="86" width="26" height="30" rx="3" fill={BRASS} />
      <rect x="116" y="82" width="46" height="38" rx="5" fill={t.body} />
      <circle cx="139" cy="101" r="10" fill={STEEL} stroke={INK} strokeOpacity=".4" />
      <path d="M134 101V58c0-6 10-6 10 0v43z" fill={RED} />
      <rect x="128" y="120" width="20" height="22" fill={BRASS} /><path d="M128 126h20M128 132h20M128 138h20" stroke="#7c5a17" strokeOpacity=".5" />
      <rect x="162" y="88" width="30" height="26" rx="3" fill={BRASS} /><path d="M169 88v26M176 88v26M183 88v26" stroke="#7c5a17" strokeOpacity=".55" />
      <rect x="192" y="96" width="20" height="10" fill={STEEL} />
    </g>
  ),
  servicewrench: () => (
    <g transform="rotate(-28 120 100)">
      <rect x="44" y="88" width="152" height="24" rx="11" fill={STEEL} stroke="#78716c" />
      <circle cx="40" cy="100" r="26" fill={STEEL} stroke="#78716c" /><circle cx="200" cy="100" r="30" fill={STEEL} stroke="#78716c" />
      <circle cx="40" cy="100" r="17" fill="#d6d3d1" stroke="#78716c" /><circle cx="200" cy="100" r="20" fill="#d6d3d1" stroke="#78716c" />
      <rect x="33" y="93" width="14" height="14" fill={INK} /><rect x="191" y="91" width="18" height="18" fill={INK} />
      <path d="M64 88l10-8 8 8M170 88l-10-8-8 8" fill={DARK} />
      <path d="M84 100h72" stroke="#78716c" strokeWidth="6" strokeLinecap="round" opacity=".45" />
    </g>
  ),
  scale: (t) => (
    <>
      <path d="M92 30h26v10H92z" fill={STEEL} />
      <path d="M72 62c0-18 66-18 66 0v66H72z" fill="#f59e8b" /><path d="M72 62c0-18 66-18 66 0v10H72z" fill="#fde047" />
      <path d="M118 48v80h20V62c0-8-8-12-20-14z" fill={INK} opacity=".08" />
      <path d="M36 128h138l14 20H22z" fill={DARK} /><path d="M22 148h166v16a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill={t.body} />
      <path d="M22 158h166v6a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill={t.shade} />
      <rect x="160" y="54" width="58" height="68" rx="9" fill={t.body} /><rect x="166" y="60" width="46" height="56" rx="6" fill={DARK} />
      {lcd(170, 65, 38, 20, "6 lb 4", 8.5)}
      <circle cx="180" cy="101" r="5" fill="#a8a29e" /><circle cx="198" cy="101" r="5" fill="#22c55e" />
    </>
  ),
  leakdetector: (t) => (
    <>
      <path d="M124 74C120 34 70 20 40 34" fill="none" stroke={MID} strokeWidth="8" strokeLinecap="round" />
      <path d="M124 74C120 34 70 20 40 34" fill="none" stroke="#a8a29e" strokeWidth="8" strokeDasharray="2 4" />
      <path d="M44 26L18 34l4 12 26-6z" fill={INK} />
      <path d="M100 70h52c10 0 14 8 12 18l-16 82c-2 8-8 12-16 12h-12c-8 0-14-4-16-12L88 88c-2-10 2-18 12-18z" fill={t.body} />
      <path d="M100 112h52l-12 58c-2 6-4 12-14 12s-12-6-14-12z" fill={DARK} />
      <rect x="102" y="80" width="48" height="24" rx="4" fill="#0c1a24" />
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={107 + i * 6.8} y={98 - (3 + i * 2.2)} width="4.5" height={3 + i * 2.2} fill={i > 3 ? "#ef4444" : "#4ade80"} />)}
      <circle cx="126" cy="124" r="8" fill={t.body} />
      <path d="M12 52c-5 5-5 10 0 15M22 56c-4 4-4 8 0 12" fill="none" stroke="#0891b2" strokeWidth="2.5" strokeLinecap="round" opacity=".7" />
    </>
  ),
  vacpump: (t) => (
    <>
      <path d="M70 48c0-24 86-24 86 0" fill="none" stroke={DARK} strokeWidth="10" strokeLinecap="round" />
      <rect x="28" y="60" width="92" height="84" rx="16" fill={DARK} />
      {[42, 54, 66, 78, 90].map((x) => <path key={x} d={`M${x} 68v68`} stroke="#78716c" strokeWidth="3" />)}
      <rect x="112" y="52" width="96" height="96" rx="12" fill={t.body} /><path d="M112 126h96v10a12 12 0 0 1-12 12h-72a12 12 0 0 1-12-12z" fill={t.shade} />
      <circle cx="160" cy="100" r="21" fill="#fef3c7" stroke={DARK} strokeWidth="5" /><path d="M141 106a21 21 0 0 0 38 0z" fill="#d97706" opacity=".75" />
      <path d="M150 40h12v12h-12zM174 40h12v12h-12z" fill={BRASS} /><path d="M147 34h18v7h-18zM171 34h18v7h-18z" fill={INK} />
      <path d="M20 148h196v10H20z" fill={INK} /><path d="M34 158h26v12H34zM176 158h26v12h-26z" fill={MID} />
    </>
  ),
  recovery: (t) => (
    <>
      <path d="M84 36c0-18 72-18 72 0v10H84z" fill="none" stroke={DARK} strokeWidth="9" />
      <rect x="46" y="44" width="148" height="126" rx="18" fill={t.body} /><path d="M46 140h148v12a18 18 0 0 1-18 18H64a18 18 0 0 1-18-18z" fill={t.shade} />
      <rect x="58" y="56" width="124" height="78" rx="10" fill={DARK} />
      <rect x="68" y="64" width="62" height="36" rx="4" fill="#0c1a24" /><text x="99" y="80" textAnchor="middle" fontSize="9" fill="#7dd3fc" fontFamily="ui-sans-serif, system-ui">RECOVER</text>
      <text x="99" y="94" textAnchor="middle" fontSize="12" fontWeight="700" fill="#e0f2fe" fontFamily="ui-monospace, monospace">62 psi</text>
      <circle cx="156" cy="84" r="17" fill="#44403c" stroke={t.body} strokeWidth="2.5" /><rect x="153" y="69" width="6" height="20" rx="3" fill={t.body} />
      <circle cx="78" cy="118" r="6" fill="#22c55e" /><circle cx="96" cy="118" r="6" fill="#a8a29e" /><circle cx="114" cy="118" r="6" fill="#ef4444" />
      <path d="M194 74h16v13h-16z" fill={BRASS} /><path d="M194 108h16v13h-16z" fill={BRASS} />
      {lead("M210 80c16 0 14 50 10 94", BLUE, 5)}{lead("M210 114c8 6 2 30-6 62", RED, 5)}
    </>
  ),
  manometer: (t) => (
    <>
      <rect x="76" y="38" width="88" height="140" rx="14" fill={t.body} /><rect x="84" y="47" width="72" height="122" rx="9" fill={DARK} />
      <path d="M94 26h12v13H94zM134 26h12v13h-12z" fill={BRASS} />
      {lead("M100 28C100 4 56 2 44 28s-26 42-22 84", "#eab308", 5)}{lead("M140 28C140 4 184 2 196 28s26 42 22 84", "#e7e5e4", 5)}
      <path d="M19 112h7v34h12v7H19zM215 112h7v41h-19v-7h12z" fill={STEEL} />
      {lcd(91, 54, 58, 38, "0.52", 20)}
      <text x="120" y="104" textAnchor="middle" fontSize="8.5" fill="#d6d3d1" fontFamily="ui-sans-serif, system-ui">in. of water</text>
      <rect x="94" y="112" width="22" height="13" rx="4" fill="#78716c" /><rect x="124" y="112" width="22" height="13" rx="4" fill="#78716c" />
      <rect x="94" y="132" width="52" height="14" rx="5" fill={t.body} /><rect x="104" y="152" width="32" height="10" rx="4" fill="#78716c" />
    </>
  ),
  combustion: (t) => (
    <>
      <rect x="54" y="26" width="84" height="150" rx="14" fill={t.body} /><rect x="62" y="35" width="68" height="132" rx="9" fill={DARK} />
      <rect x="69" y="42" width="54" height="60" rx="4" fill="#0c1a24" />
      <text x="74" y="57" fontSize="10" fill="#7dd3fc" fontFamily="ui-monospace, monospace">O2  6.1</text><text x="74" y="72" fontSize="10" fill="#fca5a5" fontFamily="ui-monospace, monospace">CO   28</text><text x="74" y="87" fontSize="10" fill="#fde68a" fontFamily="ui-monospace, monospace">F   318</text>
      {[116, 134, 152].map((y) => [78, 96, 114].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.5" fill={y === 116 && x === 96 ? t.body : "#78716c"} />))}
      {lead("M96 176c0 22 60 18 70-6s6-54 12-78", INK, 5)}
      <path d="M168 60h20l3 34h-26z" fill={DARK} /><rect x="175" y="12" width="6" height="50" fill={STEEL} />
      <path d="M206 34c8 10 12 16 6 24-5 6-15 4-16-5-1-6 6-9 10-19z" fill="#f97316" opacity=".85" />
    </>
  ),
  psychrometer: (t) => (
    <>
      <rect x="14" y="26" width="26" height="150" fill="#d6d3d1" /><path d="M14 26h26M14 176h26" stroke="#78716c" strokeWidth="3" />
      <path d="M96 100C70 100 66 78 42 78H22" fill="none" stroke={MID} strokeWidth="7" strokeLinecap="round" /><rect x="12" y="73" width="20" height="10" rx="4" fill={INK} />
      <path d="M36 66h9v24h-9z" fill={DARK} />
      <rect x="92" y="80" width="88" height="40" rx="17" fill={t.body} /><path d="M118 86h54a14 14 0 0 1 0 28h-54z" fill={DARK} />
      <circle cx="134" cy="100" r="6" fill="#22c55e" /><path d="M150 92v16M157 92v16M164 92v16" stroke="#78716c" strokeWidth="3" />
      <path d="M190 88c6 7 6 17 0 24M200 80c11 12 11 28 0 40M210 72c16 17 16 39 0 56" fill="none" stroke="#a8a29e" strokeWidth="4" strokeLinecap="round" />
      <path d="M66 128c7 10 11 15 11 21a11 11 0 0 1-22 0c0-6 4-11 11-21z" fill="#38bdf8" />
    </>
  ),
  screwdriver: (t) => (
    <g transform="rotate(-32 120 100)">
      <path d="M12 84h86c8 0 12 6 18 8v16c-6 2-10 8-18 8H12c-8 0-10-8-10-16s2-16 10-16z" fill={t.body} />
      <path d="M12 84h86c4 0 7 1 9 3H8c1-2 2-3 4-3z" fill="#fff" opacity=".28" />
      <path d="M22 92h66M22 100h66M22 108h66" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
      <rect x="114" y="91" width="58" height="18" rx="3" fill={STEEL} />
      <path d="M172 88h20v24h-20z" fill={STEEL} stroke="#78716c" /><path d="M192 94h22l10 4v4l-10 4h-22z" fill="#78716c" />
    </g>
  ),
  nutdriver: (t) => (
    <>
      {[[-14, t.body, "1/4", 11], [18, RED, "5/16", 14]].map(([dy, c, label, r]) => (
        <g key={label as string} transform={`translate(0 ${dy as number}) rotate(-20 120 100)`}>
          <path d="M14 78h72c7 0 9 7 16 8v12c-7 1-9 8-16 8H14C6 106 4 100 4 92s2-14 10-14z" fill={c as string} />
          <path d="M22 86h52M22 92h52M22 98h52" stroke={DARK} strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
          <rect x="100" y="87" width="104" height="10" fill={STEEL} />
          <rect x="200" y={92 - (r as number)} width="26" height={2 * (r as number)} rx="3" fill={STEEL} stroke="#78716c" />
          <text x="48" y="118" fontSize="0" fill={INK}>{label as string}</text>
        </g>
      ))}
    </>
  ),
  pliers: (t) => (
    <g transform="rotate(18 120 100)">
      <path d="M106 78C88 104 66 140 60 184c-1 8 12 10 14 2 6-32 24-60 44-86z" fill={t.body} />
      <path d="M130 84c20 24 40 56 46 98 1 8-12 10-14 2-8-34-28-56-48-78z" fill={t.shade} />
      <path d="M94 92c-6-26 4-58 28-76l12 14c-12 10-16 22-14 34l20 22-20 20z" fill={STEEL} stroke="#57534e" />
      <path d="M124 60c10-4 18-14 18-28l14 2c4 22-4 40-20 50z" fill={STEEL} stroke="#57534e" />
      <path d="M120 40l10 6M118 50l11 4M142 40l-9 5M139 50l-9 3" stroke="#44403c" strokeWidth="2.5" />
      <circle cx="116" cy="84" r="8" fill="#78716c" stroke={INK} /><path d="M100 76l22 26" stroke="#57534e" strokeWidth="2" strokeDasharray="3 3" />
    </g>
  ),
  tubecutter: (t) => (
    <>
      <rect x="16" y="78" width="208" height="26" rx="3" fill={COPPER} /><path d="M16 84h208" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
      <path d="M124 78v26" stroke="#7c3f12" strokeWidth="2.5" />
      <path d="M86 40h76a10 10 0 0 1 10 10v14h-20V58H98v64h54v-6h20v14a10 10 0 0 1-10 10H86a10 10 0 0 1-10-10V50a10 10 0 0 1 10-10z" fill={t.body} />
      <path d="M76 126h96v4a10 10 0 0 1-10 10H86a10 10 0 0 1-10-10z" fill={t.shade} />
      <circle cx="124" cy="68" r="12" fill={STEEL} stroke="#57534e" /><circle cx="124" cy="68" r="3" fill={INK} />
      <circle cx="112" cy="112" r="8" fill={STEEL} stroke="#57534e" /><circle cx="136" cy="112" r="8" fill={STEEL} stroke="#57534e" />
      <rect x="116" y="140" width="16" height="16" fill={STEEL} /><path d="M98 154h52v26a6 6 0 0 1-6 6h-40a6 6 0 0 1-6-6z" fill={DARK} />
      {[106, 115, 124, 133, 142].map((x) => <path key={x} d={`M${x} 158v24`} stroke="#78716c" strokeWidth="3" />)}
    </>
  ),
  insulated: () => (
    <>
      {[["#ea6a1f", 40], ["#ea6a1f", 80], ["#ea6a1f", 120], ["#ea6a1f", 160], ["#ea6a1f", 200]].map(([c, x], i) => (
        <g key={x as number} transform={`translate(${(x as number) - 120} ${[8, -4, 4, -6, 6][i]})`}>
          <path d="M108 104h24v58c0 8-5 12-12 12s-12-4-12-12z" fill={DARK} /><path d="M108 104h24v12h-24z" fill={c as string} />
          <path d="M114 126v34M120 126v38M126 126v34" stroke="#78716c" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="115" y="38" width="10" height="66" rx="3" fill={c as string} />
          <path d={i % 2 ? "M117 22h6v16h-6z" : "M116 24l2-4h4l2 4v14h-8z"} fill={STEEL} />
        </g>
      ))}
    </>
  ),
  flaring: (t) => (
    <>
      <path d="M20 96h42l18-12v44l-18-12H20z" fill={COPPER} /><ellipse cx="80" cy="106" rx="5" ry="22" fill="#7c3f12" />
      <rect x="86" y="74" width="32" height="64" rx="6" fill={STEEL} stroke="#57534e" /><circle cx="102" cy="106" r="14" fill={INK} /><path d="M92 106l10-7v14z" fill="#d6d3d1" />
      <path d="M116 68h64a24 24 0 0 1 24 24v14a18 18 0 0 1-18 18h-70z" fill={t.body} /><path d="M116 108h88c-1 9-8 16-18 16h-70z" fill={t.shade} />
      <path d="M156 122h34l10 48h-36z" fill={DARK} /><rect x="156" y="166" width="54" height="20" rx="5" fill={INK} />
      <path d="M152 124c-6 6-6 12 0 18" stroke={RED} strokeWidth="7" fill="none" strokeLinecap="round" />
      <circle cx="176" cy="86" r="6" fill="#22c55e" />
    </>
  ),
  torque: (t) => (
    <g transform="rotate(-22 120 100)">
      <path d="M36 72c-20 4-32 20-30 34l18-6c0-8 6-14 14-14s14 6 14 14-6 14-14 14l-6 16c26 4 42-10 44-28z" fill={STEEL} stroke="#57534e" />
      <rect x="66" y="92" width="30" height="16" fill={STEEL} />
      <rect x="94" y="78" width="70" height="44" rx="9" fill={t.body} /><rect x="100" y="84" width="58" height="32" rx="6" fill={DARK} />
      {lcd(105, 89, 34, 21, "33", 15)}<circle cx="149" cy="95" r="4" fill="#22c55e" /><circle cx="149" cy="107" r="4" fill="#ef4444" />
      <rect x="162" y="90" width="16" height="20" fill={STEEL} /><rect x="176" y="86" width="60" height="28" rx="11" fill={DARK} />
      {[188, 198, 208, 218].map((x) => <path key={x} d={`M${x} 90v20`} stroke="#78716c" strokeWidth="3" />)}
    </g>
  ),
  impact: (t) => (
    <>
      <path d="M22 66h20v16H22z" fill={STEEL} /><path d="M8 70h14v8H8z" fill="#78716c" /><path d="M42 54h30v40H42z" fill={DARK} />
      <path d="M70 44h92a24 24 0 0 1 24 24v12a22 22 0 0 1-22 22H70z" fill={t.body} /><path d="M70 86h114c-3 9-10 16-20 16H70z" fill={t.shade} />
      <path d="M150 52h24M150 60h28M150 68h30" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
      <path d="M112 100h42l12 48h-42z" fill={DARK} /><path d="M108 102c-7 8-6 16 1 24" stroke={INK} strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M106 146h76a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6h-76a6 6 0 0 1-6-6v-28a6 6 0 0 1 6-6z" fill={INK} /><path d="M100 162h88v8h-88z" fill={t.body} />
    </>
  ),
  bag: (t) => (
    <>
      <path d="M90 34c0-22 60-22 60 0" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M62 44c0-8 6-12 14-12h88c8 0 14 4 14 12l8 112H54z" fill={t.body} /><path d="M66 46c14 10 94 10 108 0" fill="none" stroke="#a8a29e" strokeWidth="3" strokeDasharray="4 3" />
      <rect x="74" y="72" width="92" height="52" rx="6" fill={t.shade} stroke="#78716c" strokeOpacity=".5" />
      <path d="M96 72v52M120 72v52M144 72v52" stroke="#78716c" strokeOpacity=".6" strokeWidth="2" />
      <path d="M81 58h8v18h-8z" fill="#ea6a1f" /><path d="M104 54h8v22h-8z" fill={RED} /><path d="M128 56h8v20h-8z" fill="#f5c518" /><path d="M151 58h8v18h-8z" fill={BLUE} />
      <rect x="70" y="130" width="100" height="18" rx="4" fill="#57534e" opacity=".55" />
      <path d="M50 152h140l4 18a6 6 0 0 1-6 8H52a6 6 0 0 1-6-8z" fill={INK} />
    </>
  ),
  tote: () => (
    <>
      <path d="M74 80C74 14 166 14 166 80" fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <path d="M84 40h10v50H84zM104 46h9v44h-9zM146 42h10v48h-10z" fill={STEEL} /><path d="M81 54h16v28H81z" fill={RED} /><path d="M101 60h15v24h-15z" fill="#f5c518" /><path d="M143 56h16v28h-16z" fill={BLUE} /><path d="M122 58h16v28h-16z" fill="#57534e" />
      <path d="M50 78h140l-8 82H58z" fill={INK} /><path d="M50 78h140l-1 12H51z" fill="#ea6a1f" />
      {[62, 94, 126, 158].map((x) => <rect key={x} x={x} y="104" width="24" height="46" rx="4" fill="#3f3b38" stroke="#78716c" strokeOpacity=".6" />)}
      <path d="M52 156h136l2 14a6 6 0 0 1-6 8H56a6 6 0 0 1-6-8z" fill={DARK} />
    </>
  ),
};

export function ToolArt({ art, maker, className }: { readonly art: ToolArtId; readonly maker: string; readonly className?: string }) {
  const tone = TONES[maker] ?? { body: "#c2a05a", shade: "#a4823a" };
  return (
    <svg viewBox="0 0 240 200" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ta-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5f5f4" /><stop offset=".5" stopColor="#a8a29e" /><stop offset="1" stopColor="#d6d3d1" /></linearGradient>
        <linearGradient id="ta-copper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e6a274" /><stop offset=".55" stopColor="#b8682f" /><stop offset="1" stopColor="#8a4a1d" /></linearGradient>
        <linearGradient id="ta-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0d58a" /><stop offset=".55" stopColor="#c0983a" /><stop offset="1" stopColor="#94701f" /></linearGradient>
      </defs>
      <ellipse cx="120" cy="190" rx="84" ry="6" fill="#1c1917" opacity=".10" />
      {ART[art](tone)}
    </svg>
  );
}

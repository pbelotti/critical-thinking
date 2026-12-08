// Hand-made vector art for the coaches and games (no image files, crisp at any size).

const BODY = "M18 72 C18 40 38 24 60 24 C82 24 102 40 102 72 C102 98 84 110 60 110 C36 110 18 98 18 72Z";

function base(fill: string, shade: string, belly = "rgba(255,255,255,0.18)") {
  return `
    <ellipse cx="60" cy="112" rx="34" ry="5" fill="rgba(0,0,0,0.12)"/>
    <path d="${BODY}" fill="${fill}"/>
    <path d="M22 80 C26 100 42 108 60 108 C78 108 94 100 98 80 C92 96 78 102 60 102 C42 102 28 96 22 80Z" fill="${shade}"/>
    <ellipse cx="44" cy="42" rx="12" ry="7" fill="${belly}" transform="rotate(-25 44 42)"/>`;
}

function eye(cx: number, cy: number, r = 9, px = 0, py = 0) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/><circle cx="${cx + px}" cy="${cy + py}" r="${r * 0.52}" fill="#1f1a3d"/><circle cx="${cx + px + r * 0.2}" cy="${cy + py - r * 0.25}" r="${r * 0.17}" fill="#fff"/>`;
}

function cheeks(color = "rgba(255,120,150,0.45)") {
  return `<ellipse cx="34" cy="80" rx="7" ry="4" fill="${color}"/><ellipse cx="86" cy="80" rx="7" ry="4" fill="${color}"/>`;
}

/** Teen version: headphones on the head (band behind hats, cups in front) and a sparkle. */
function teenBack() {
  return `<path d="M17 72 C14 14 106 14 103 72" fill="none" stroke="#1f1a3d" stroke-width="7" stroke-linecap="round"/>`;
}
function teenFront(accent: string) {
  return `
    <rect x="8" y="58" width="17" height="26" rx="8" fill="#1f1a3d"/><rect x="11" y="62" width="10" height="18" rx="5" fill="${accent}"/>
    <rect x="95" y="58" width="17" height="26" rx="8" fill="#1f1a3d"/><rect x="99" y="62" width="10" height="18" rx="5" fill="${accent}"/>
    <path d="M104 14 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#ffd23f"/>`;
}

const PERSONA_SVG: Record<string, (teen: boolean) => string> = {
  skeptic: (teen) => `
    ${base("#8b6cff", "#6f50e6")}
    ${teen ? teenBack() : ""}
    <path d="M36 50 L52 53" stroke="#2b1d6b" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M68 44 Q78 36 88 44" fill="none" stroke="#2b1d6b" stroke-width="4.5" stroke-linecap="round"/>
    ${eye(45, 64, 9, 2, -1)}${eye(77, 62, 11, 2, -2)}
    ${cheeks()}
    <path d="M50 88 q5 -4 10 0 t10 0" fill="none" stroke="#2b1d6b" stroke-width="4" stroke-linecap="round"/>
    <circle cx="72" cy="98" r="9" fill="#9d84ff" stroke="#6f50e6" stroke-width="2"/>
    <path d="M68 92 q4 -6 8 -2" fill="none" stroke="#6f50e6" stroke-width="2.5" stroke-linecap="round"/>
    <g transform="translate(96 22)"><circle r="15" fill="#fff" stroke="#e6e1f5" stroke-width="2"/><path d="M-18 12 l-4 8 10 -5z" fill="#fff"/>
      <text x="0" y="7" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="22" fill="#7c5cff">?</text></g>
    ${teen ? teenFront("#ffd23f") : ""}`,

  detective: (teen) => `
    ${base("#27bcd9", "#1597b3")}
    ${teen ? teenBack() : ""}
    <path d="M24 50 C24 22 96 22 96 50 Z" fill="#c98a4b"/>
    <path d="M30 44 C34 28 86 28 90 44" fill="none" stroke="#a86d34" stroke-width="3"/>
    <path d="M40 30 L44 50 M60 24 L60 50 M80 30 L76 50" stroke="#a86d34" stroke-width="2.5"/>
    <ellipse cx="60" cy="50" rx="42" ry="7" fill="#9a5f2a"/>
    <path d="M56 24 q4 -8 8 0" fill="#9a5f2a"/>
    ${eye(44, 68, 8.5, 1, 0)}
    <path d="M36 58 L52 56" stroke="#0b4f5e" stroke-width="4" stroke-linecap="round"/>
    <circle cx="78" cy="68" r="17" fill="rgba(210,245,255,0.55)" stroke="#3b3355" stroke-width="5"/>
    ${eye(78, 68, 12, 2, 1)}
    <path d="M90 81 L106 100" stroke="#6b4a2b" stroke-width="8" stroke-linecap="round"/>
    ${cheeks("rgba(255,140,150,0.4)")}
    <path d="M46 90 q10 8 20 0" fill="none" stroke="#0b4f5e" stroke-width="4" stroke-linecap="round"/>
    ${teen ? teenFront("#ff8a3d") : ""}`,

  time_traveler: (teen) => `
    ${base("#ffb43d", "#f09a12")}
    ${teen ? teenBack() : ""}
    <rect x="38" y="4" width="44" height="34" rx="5" fill="#3b2a55"/>
    <rect x="38" y="26" width="44" height="7" fill="#ffd23f"/>
    <g transform="translate(72 29.5)"><circle r="6" fill="#e0a800"/><circle r="2.5" fill="#3b2a55"/>
      <path d="M0 -8 V-5 M0 5 V8 M-8 0 H-5 M5 0 H8" stroke="#e0a800" stroke-width="2.5"/></g>
    <ellipse cx="60" cy="38" rx="34" ry="6" fill="#2a1d40"/>
    ${eye(44, 62, 10, 0, -1)}${eye(76, 62, 10, 0, -1)}
    <circle cx="76" cy="62" r="13" fill="none" stroke="#c48a00" stroke-width="3"/>
    <path d="M86 72 C92 84 88 96 80 104" fill="none" stroke="#c48a00" stroke-width="2" stroke-dasharray="3 3"/>
    <path d="M36 48 q8 -6 16 -2 M68 46 q8 -4 16 2" fill="none" stroke="#7a4a00" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 82 C48 76 56 78 60 82 C64 78 72 76 76 82 C72 86 64 84 60 82 C56 84 48 86 44 82Z" fill="#7a4a00"/>
    <ellipse cx="60" cy="92" rx="6" ry="5" fill="#7a2f00"/>
    ${cheeks()}
    <g transform="translate(16 92)"><circle r="11" fill="#fff4c2" stroke="#c48a00" stroke-width="3"/><path d="M0 0 V-6 M0 0 H5" stroke="#3b2a55" stroke-width="2.5" stroke-linecap="round"/><rect x="-3" y="-16" width="6" height="4" rx="1" fill="#c48a00"/></g>
    ${teen ? teenFront("#7c5cff") : ""}`,

  devils_advocate: (teen) => `
    ${base("#ff5577", "#e0325a")}
    ${teen ? teenBack() : ""}
    <path d="M36 36 C30 22 32 12 36 6 C40 16 46 24 50 30Z" fill="#8b1238"/>
    <path d="M84 36 C90 22 88 12 84 6 C80 16 74 24 70 30Z" fill="#8b1238"/>
    <path d="M100 88 C114 86 116 72 108 66" fill="none" stroke="#e0325a" stroke-width="5" stroke-linecap="round"/>
    <path d="M104 60 L114 66 L104 70Z" fill="#8b1238"/>
    ${eye(45, 64, 10, 1, 0)}
    <path d="M68 66 Q76 58 84 66" fill="none" stroke="#5c0a24" stroke-width="5" stroke-linecap="round"/>
    <path d="M35 50 L53 54 M68 52 Q76 46 86 50" fill="none" stroke="#5c0a24" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M42 82 Q60 100 80 80 Q62 90 42 82Z" fill="#5c0a24"/>
    <path d="M48 85 Q60 93 74 84 L72 86 Q60 92 50 87Z" fill="#fff"/>
    ${cheeks("rgba(255,200,210,0.5)")}
    ${teen ? teenFront("#22d3ee") : ""}`,
};

export function personaArt(id: string, teen = false): string {
  const draw = PERSONA_SVG[id] ?? PERSONA_SVG.skeptic;
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${draw(teen)}</svg>`;
}

const GAME_SVG: Record<string, string> = {
  opinion_defense: `
    <path d="M32 5 L55 13 V30 C55 46 45 55 32 60 C19 55 9 46 9 30 V13Z" fill="#fff"/>
    <path d="M32 11 L49 17 V30 C49 42 42 49 32 53 C22 49 15 42 15 30 V17Z" fill="#e9e3ff"/>
    <path d="M32 18 l4.5 9.5 10.5 1.2 -7.8 7.1 2.2 10.3 -9.4 -5.3 -9.4 5.3 2.2 -10.3 -7.8 -7.1 10.5 -1.2z" fill="#ffd23f" stroke="#e0a800" stroke-width="1.5" stroke-linejoin="round"/>`,
  switch_sides: `
    <circle cx="20" cy="32" r="13" fill="#fff"/><circle cx="44" cy="32" r="13" fill="#bbf7d0"/>
    <path d="M14 14 C24 4 40 4 50 14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M52 6 L52 17 L41 15Z" fill="#fff"/>
    <path d="M50 50 C40 60 24 60 14 50" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M12 58 L12 47 L23 49Z" fill="#fff"/>
    <text x="20" y="38" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="17" fill="#16a34a">A</text>
    <text x="44" y="38" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="17" fill="#166534">B</text>`,
  explain_back: `
    <rect x="6" y="10" width="52" height="36" rx="5" fill="#2f5d50" stroke="#fff" stroke-width="4"/>
    <path d="M14 22 h18 M14 30 h12 M14 38 h20" stroke="#e8fff6" stroke-width="3" stroke-linecap="round"/>
    <circle cx="44" cy="28" r="9" fill="#ffd23f"/><rect x="40" y="36" width="8" height="5" rx="1.5" fill="#fff"/>
    <path d="M44 14 v-4 M54 18 l3 -3 M34 18 l-3 -3" stroke="#ffd23f" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M22 46 L16 58 M42 46 L48 58" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  spot_trick: `
    <ellipse cx="30" cy="52" rx="24" ry="6" fill="#1f1a3d"/>
    <path d="M14 52 L18 20 H42 L46 52Z" fill="#1f1a3d"/><rect x="17" y="38" width="27" height="6" fill="#fff"/>
    <path d="M40 24 L58 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M55 11 L58 8" stroke="#1f1a3d" stroke-width="5" stroke-linecap="round"/>
    <path d="M52 26 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z M8 12 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z M34 6 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z" fill="#ffd23f"/>`,
  headline_check: `
    <rect x="6" y="8" width="40" height="48" rx="4" fill="#fff"/>
    <rect x="11" y="13" width="30" height="7" rx="1.5" fill="#1f1a3d"/>
    <path d="M11 26 h30 M11 32 h30 M11 38 h18 M11 44 h22" stroke="#c7d2fe" stroke-width="3" stroke-linecap="round"/>
    <circle cx="42" cy="38" r="12" fill="rgba(224,247,251,0.9)" stroke="#1f1a3d" stroke-width="4.5"/>
    <path d="M51 47 L60 57" stroke="#1f1a3d" stroke-width="6" stroke-linecap="round"/>
    <text x="42" y="43" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="14" fill="#e11d48">?</text>`,
  philosopher_arena: `
    <path d="M6 22 L32 6 L58 22Z" fill="#fff"/><rect x="8" y="22" width="48" height="5" rx="1.5" fill="#fff"/>
    <rect x="12" y="29" width="6" height="20" fill="#e0e7ff"/><rect x="24" y="29" width="6" height="20" fill="#e0e7ff"/><rect x="36" y="29" width="6" height="20" fill="#e0e7ff"/><rect x="48" y="29" width="6" height="20" fill="#e0e7ff"/>
    <rect x="6" y="50" width="52" height="6" rx="1.5" fill="#fff"/>
    <circle cx="32" cy="15" r="3.2" fill="#ffd23f"/>`,
  dinner_table: `
    <ellipse cx="32" cy="44" rx="22" ry="10" fill="#fff"/><ellipse cx="32" cy="43" rx="14" ry="5.5" fill="#ffe8d6"/>
    <path d="M6 30 V52 M2 30 V36 Q6 40 10 36 V30" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M58 30 C62 34 62 42 58 44 V52" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M8 6 h20 a5 5 0 0 1 5 5 v8 a5 5 0 0 1 -5 5 h-12 l-6 5 v-5 a5 5 0 0 1 -2 -5 v-8 a5 5 0 0 1 0 0z" fill="#ffd23f"/>
    <path d="M56 4 h-20 a5 5 0 0 0 -5 5 v8 a5 5 0 0 0 5 5 h12 l6 5 v-5 a5 5 0 0 0 4 -5 v-8 a5 5 0 0 0 -2 -5z" fill="#a5f3fc"/>
    <path d="M14 15 h12 M38 13 h12" stroke="#1f1a3d" stroke-width="3" stroke-linecap="round"/>`,
};

export function gameArt(id: string): string {
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${GAME_SVG[id] ?? GAME_SVG.opinion_defense}</svg>`;
}

/** Wraps static SVG markup (from this file only) in an element. */
export function svgEl(markup: string, cls: string): HTMLElement {
  const span = document.createElement("span");
  span.className = cls;
  span.innerHTML = markup;
  return span;
}

// Parametric cartoon portraits of real philosophers (busts), drawn as SVG.

export interface Look {
  skin: "pale" | "fair" | "tan" | "olive" | "brown" | "dark";
  hair:
    | "bald"
    | "bald_fringe"
    | "receding"
    | "short"
    | "side_part"
    | "messy"
    | "curly"
    | "afro"
    | "long"
    | "wavy_long"
    | "wig"
    | "topknot"
    | "bob"
    | "updo"
    | "pulled_back";
  hairColor: "white" | "grey" | "black" | "brown" | "blond" | "red" | "auburn";
  beard?: "none" | "full" | "long" | "bushy" | "short" | "goatee" | "mustache" | "walrus" | "wispy" | "sideburns" | "stubble";
  glasses?: "none" | "round" | "square" | "thick";
  hat?: "none" | "laurel" | "scholar" | "turban" | "beret" | "hood" | "flat_cap" | "skullcap" | "headwrap";
  outfit: "toga" | "robe" | "cross_robe" | "monk" | "ruff" | "coat" | "suit" | "turtleneck" | "shirt" | "dress" | "sweater";
  outfitColor?: string;
  nose?: "normal" | "big" | "snub" | "long";
  brows?: "normal" | "bushy" | "thin";
  extra?: "none" | "pipe" | "scroll" | "quill" | "bowtie" | "tie";
  bg?: string;
  /** "woman" changes face shape slightly and adds lashes. */
  face?: "man" | "woman";
}

const SKIN: Record<Look["skin"], [string, string]> = {
  pale: ["#fde7d6", "#f1cdb5"],
  fair: ["#f9d6b8", "#ebbb98"],
  tan: ["#e8b88a", "#d29b6c"],
  olive: ["#d9a878", "#c08a5c"],
  brown: ["#a8704a", "#8d5a38"],
  dark: ["#6e452c", "#57341f"],
};
const HAIR: Record<Look["hairColor"], [string, string]> = {
  white: ["#f4f2ee", "#d9d5cc"],
  grey: ["#b8b6b2", "#94918b"],
  black: ["#2b2522", "#171311"],
  brown: ["#6b4426", "#523219"],
  blond: ["#e6c36a", "#c9a24a"],
  red: ["#c2552b", "#9e3f1c"],
  auburn: ["#8a3b22", "#6d2a16"],
};

const HX = 60;
const HY = 54;

function hairBack(l: Look, c: string, d: string): string {
  switch (l.hair) {
    case "long":
      return `<path d="M34 46 C32 26 88 26 86 46 L88 92 C80 98 40 98 32 92Z" fill="${d}"/>`;
    case "wavy_long":
      return `<path d="M33 44 C32 24 88 24 87 44 C92 56 84 62 90 72 C94 84 84 92 80 96 L40 96 C36 92 26 84 30 72 C36 62 28 56 33 44Z" fill="${d}"/>`;
    case "bob":
      return `<path d="M34 46 C32 24 88 24 86 46 L88 76 C84 82 76 80 74 76 L46 76 C44 80 36 82 32 76Z" fill="${d}"/>`;
    case "updo":
      return `<circle cx="${HX}" cy="22" r="11" fill="${c}"/><circle cx="${HX}" cy="22" r="11" fill="none" stroke="${d}" stroke-width="2"/>`;
    case "wig":
      return `<path d="M34 50 C30 26 90 26 86 50 L88 80 C80 86 40 86 32 80Z" fill="${d}"/>`;
    case "afro":
      return `<circle cx="${HX}" cy="44" r="32" fill="${c}"/>`;
    case "pulled_back":
      return `<ellipse cx="${HX}" cy="38" rx="25" ry="20" fill="${d}"/><circle cx="${HX + 20}" cy="30" r="8" fill="${d}"/>`;
    default:
      return "";
  }
}

function hairFront(l: Look, c: string, d: string): string {
  switch (l.hair) {
    case "bald":
      return `<ellipse cx="52" cy="36" rx="7" ry="4" fill="rgba(255,255,255,0.35)" transform="rotate(-20 52 36)"/>`;
    case "bald_fringe":
      return `<path d="M37 46 C34 52 35 62 38 66 L42 64 C40 58 40 52 42 46Z" fill="${c}"/><path d="M83 46 C86 52 85 62 82 66 L78 64 C80 58 80 52 78 46Z" fill="${c}"/>
        <ellipse cx="52" cy="36" rx="7" ry="4" fill="rgba(255,255,255,0.35)" transform="rotate(-20 52 36)"/>`;
    case "receding":
      return `<path d="M37 50 C34 36 44 28 50 30 C48 36 44 42 42 50Z M83 50 C86 36 76 28 70 30 C72 36 76 42 78 50Z" fill="${c}"/><path d="M48 29 C54 26 66 26 72 29 C66 28 54 28 48 29Z" fill="${d}"/>`;
    case "short":
      return `<path d="M36 50 C34 30 46 24 60 24 C74 24 86 30 84 50 C80 42 78 38 72 36 C64 38 54 38 46 36 C42 38 40 42 36 50Z" fill="${c}"/>`;
    case "side_part":
      return `<path d="M36 50 C34 30 46 23 60 23 C76 23 86 30 84 50 C82 42 80 38 76 35 C66 36 56 34 50 30 C46 36 40 40 36 50Z" fill="${c}"/><path d="M50 30 C56 26 66 25 74 28" fill="none" stroke="${d}" stroke-width="1.5"/>`;
    case "messy":
      return `<path d="M35 50 C32 40 34 30 40 26 L42 20 L48 25 L52 17 L57 24 L63 16 L66 24 L73 18 L74 26 L81 24 C86 32 87 42 85 50 C80 42 76 38 70 36 C62 38 52 38 46 36 C42 40 38 44 35 50Z" fill="${c}"/>`;
    case "curly":
      return [
        [40, 40, 7], [46, 31, 8], [56, 27, 8], [66, 27, 8], [75, 31, 8], [81, 40, 7], [38, 50, 5], [83, 50, 5],
      ]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path d="M${x - r / 2} ${y} q${r / 2} -${r / 2} ${r} 0" fill="none" stroke="${d}" stroke-width="1.4"/>`)
        .join("");
    case "afro":
      return `<path d="M36 46 C40 36 50 32 60 32 C70 32 80 36 84 46 C78 40 70 38 60 38 C50 38 42 40 36 46Z" fill="${d}"/>`;
    case "long":
      return `<path d="M36 52 C33 30 46 24 60 24 C74 24 87 30 84 52 C82 40 74 32 60 32 C46 32 38 40 36 52Z" fill="${c}"/><path d="M60 25 V33" stroke="${d}" stroke-width="1.5"/>`;
    case "wavy_long":
      return `<path d="M36 54 C30 30 46 22 60 22 C74 22 90 30 84 54 C84 42 78 34 66 32 C62 36 56 36 52 32 C42 34 36 42 36 54Z" fill="${c}"/>`;
    case "bob":
      return `<path d="M36 50 C33 28 47 22 60 22 C73 22 87 28 84 50 C80 40 74 36 66 35 C60 38 52 38 46 35 C40 38 38 44 36 50Z" fill="${c}"/>`;
    case "updo":
      return `<path d="M36 50 C33 30 46 24 60 24 C74 24 87 30 84 50 C80 40 72 34 60 34 C48 34 40 40 36 50Z" fill="${c}"/>`;
    case "pulled_back":
      return `<path d="M36 50 C34 32 46 26 60 26 C74 26 86 32 84 50 C80 40 72 34 60 34 C48 34 40 40 36 50Z" fill="${c}"/><path d="M44 32 C50 30 56 29 60 29 M76 32 C70 30 64 29 60 29" fill="none" stroke="${d}" stroke-width="1.3"/>`;
    case "wig":
      return `<path d="M36 50 C33 28 47 22 60 22 C73 22 87 28 84 50 C80 40 72 32 60 32 C48 32 40 40 36 50Z" fill="${c}"/>
        ${[50, 58, 66].map((y) => `<rect x="${28}" y="${y - 3}" width="12" height="7" rx="3.5" fill="${c}" stroke="${d}" stroke-width="1.2"/><rect x="${80}" y="${y - 3}" width="12" height="7" rx="3.5" fill="${c}" stroke="${d}" stroke-width="1.2"/>`).join("")}`;
    case "topknot":
      return `<path d="M36 50 C34 32 46 26 60 26 C74 26 86 32 84 50 C80 40 72 34 60 34 C48 34 40 40 36 50Z" fill="${c}"/><circle cx="${HX}" cy="22" r="7" fill="${c}"/><rect x="54" y="26" width="12" height="3" rx="1.5" fill="${d}"/>`;
    default:
      return "";
  }
}

function beard(l: Look, c: string, d: string): string {
  switch (l.beard) {
    case "full":
      return `<path d="M38 56 C38 76 46 90 60 92 C74 90 82 76 82 56 C80 66 76 72 70 72 C66 68 54 68 50 72 C44 72 40 66 38 56Z" fill="${c}"/><path d="M50 70 C54 66 66 66 70 70 C66 72 54 72 50 70Z" fill="${d}"/>`;
    case "long":
      return `<path d="M38 56 C38 80 48 104 60 110 C72 104 82 80 82 56 C80 66 76 72 70 72 C66 68 54 68 50 72 C44 72 40 66 38 56Z" fill="${c}"/><path d="M52 84 C56 94 58 100 60 106 M66 84 C64 94 62 100 60 106" fill="none" stroke="${d}" stroke-width="1.3"/><path d="M50 70 C54 66 66 66 70 70 C66 72 54 72 50 70Z" fill="${d}"/>`;
    case "bushy":
      return `<path d="M35 56 C30 80 40 104 60 108 C80 104 90 80 85 56 C82 66 78 72 70 72 C66 68 54 68 50 72 C42 72 38 66 35 56Z" fill="${c}"/>
        <path d="M40 80 q4 4 8 0 M52 92 q4 4 8 0 M64 90 q4 4 8 0 M72 78 q4 4 8 0" fill="none" stroke="${d}" stroke-width="1.5"/>
        <path d="M48 70 C54 65 66 65 72 70 C66 73 54 73 48 70Z" fill="${d}"/>`;
    case "short":
      return `<path d="M39 58 C40 74 48 84 60 85 C72 84 80 74 81 58 C78 66 74 71 70 71 C66 68 54 68 50 71 C46 71 42 66 39 58Z" fill="${c}"/><path d="M51 69 C55 66 65 66 69 69 C65 71 55 71 51 69Z" fill="${d}"/>`;
    case "goatee":
      return `<path d="M52 74 C52 82 56 88 60 88 C64 88 68 82 68 74 C64 76 56 76 52 74Z" fill="${c}"/><path d="M50 69 C54 66 66 66 70 69 C66 71 54 71 50 69Z" fill="${c}"/>`;
    case "mustache":
      return `<path d="M48 70 C52 65 58 67 60 68 C62 67 68 65 72 70 C68 71 64 70 60 70 C56 70 52 71 48 70Z" fill="${c}"/>`;
    case "walrus":
      return `<path d="M42 72 C44 62 56 63 60 66 C64 63 76 62 78 72 C76 78 70 76 66 73 C64 72 62 72 60 72 C58 72 56 72 54 73 C50 76 44 78 42 72Z" fill="${c}"/><path d="M50 68 q2 4 0 7 M56 66 q2 4 0 7 M64 66 q-2 4 0 7 M70 68 q-2 4 0 7" fill="none" stroke="${d}" stroke-width="1.1"/>`;
    case "wispy":
      return `<path d="M56 76 C55 90 58 100 60 106 C62 100 65 90 64 76Z" fill="${c}"/><path d="M50 69 C46 72 44 78 43 82 M70 69 C74 72 76 78 77 82" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`;
    case "sideburns":
      return `<path d="M38 48 L42 48 L43 66 C41 66 39 62 38 58Z M82 48 L78 48 L77 66 C79 66 81 62 82 58Z" fill="${c}"/>`;
    case "stubble":
      return `<path d="M40 60 C42 76 50 84 60 84 C70 84 78 76 80 60 C76 70 70 74 60 74 C50 74 44 70 40 60Z" fill="${d}" opacity="0.28"/>`;
    default:
      return "";
  }
}

function hat(l: Look): string {
  switch (l.hat) {
    case "laurel":
      return Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI * (0.9 + (i * 1.2) / 6);
        const x = HX + Math.cos(a) * 25;
        const y = 44 + Math.sin(a) * 16;
        return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5" ry="2.6" fill="#5b9b3a" transform="rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
      }).join("");
    case "scholar":
      return `<path d="M40 36 C40 18 80 18 80 36Z" fill="#1f1a2e"/><rect x="38" y="33" width="44" height="6" rx="2" fill="#2e2742"/><rect x="56" y="14" width="8" height="8" rx="2" fill="#1f1a2e"/>`;
    case "turban":
      return `<path d="M34 42 C30 18 90 18 86 42 C80 36 40 36 34 42Z" fill="${l.outfitColor === "#ffffff" ? "#efe6d2" : "#f3ead8"}"/><path d="M38 38 C48 26 72 24 84 36 M36 32 C50 22 70 20 82 28" fill="none" stroke="#d6c7a6" stroke-width="2"/><circle cx="60" cy="24" r="3" fill="#c9a24a"/>`;
    case "beret":
      return `<ellipse cx="56" cy="30" rx="26" ry="9" fill="#2b2b3a" transform="rotate(-8 56 30)"/><circle cx="58" cy="21" r="2" fill="#2b2b3a"/>`;
    case "hood":
      return `<path d="M30 56 C26 20 94 20 90 56 L88 72 C84 52 80 40 60 38 C40 40 36 52 32 72Z" fill="${l.outfitColor ?? "#7a5a3a"}" stroke="rgba(0,0,0,0.25)" stroke-width="2"/>`;
    case "flat_cap":
      return `<ellipse cx="60" cy="32" rx="28" ry="7" fill="#1f1a2e"/><path d="M42 31 C44 20 76 20 78 31Z" fill="#2e2742"/>`;
    case "skullcap":
      return `<path d="M42 34 C44 22 76 22 78 34 C70 31 50 31 42 34Z" fill="${l.outfitColor ?? "#ffffff"}"/>`;
    case "headwrap":
      return `<path d="M36 44 C30 20 90 20 84 44 C78 34 42 34 36 44Z" fill="${l.outfitColor ?? "#c2552b"}"/><path d="M42 36 C52 28 68 28 78 36" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="2"/>`;
    default:
      return "";
  }
}

function outfit(l: Look, skinD: string): string {
  const col = l.outfitColor ?? "#5b6ee1";
  const shoulders = `M16 120 C18 98 38 86 60 86 C82 86 102 98 104 120Z`;
  switch (l.outfit) {
    case "toga":
      return `<path d="${shoulders}" fill="${col}"/><path d="M28 120 C40 100 62 92 92 96 L96 104 C70 100 50 106 40 120Z" fill="rgba(0,0,0,0.12)"/><path d="M46 96 C56 104 70 108 84 104" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="2"/>`;
    case "robe":
      return `<path d="${shoulders}" fill="${col}"/><path d="M48 87 L60 104 L72 87" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="3"/>`;
    case "cross_robe":
      return `<path d="${shoulders}" fill="${col}"/><path d="M46 88 L66 120 M74 88 L56 108" stroke="#f4f0e6" stroke-width="5"/>`;
    case "monk":
      return `<path d="${shoulders}" fill="${col}"/><path d="M40 92 C48 82 72 82 80 92 C72 96 48 96 40 92Z" fill="rgba(0,0,0,0.25)"/><path d="M60 98 V120" stroke="#d8c39a" stroke-width="3"/>`;
    case "ruff":
      return `<path d="${shoulders}" fill="${col}"/><ellipse cx="60" cy="88" rx="22" ry="7" fill="#fbfaf6" stroke="#ddd6c8" stroke-width="1.5"/><path d="M42 88 q3 -4 6 0 q3 -4 6 0 q3 -4 6 0 q3 -4 6 0 q3 -4 6 0 q3 -4 6 0" fill="none" stroke="#ddd6c8" stroke-width="1.2"/>`;
    case "coat":
      return `<path d="${shoulders}" fill="${col}"/><path d="M52 86 L60 108 L68 86Z" fill="#fbfaf6"/><path d="M54 90 q6 6 12 0 q-6 10 -12 0" fill="#fbfaf6" stroke="#ddd6c8" stroke-width="1"/><path d="M48 88 L58 120 M72 88 L62 120" stroke="rgba(0,0,0,0.25)" stroke-width="2"/>`;
    case "suit":
      return `<path d="${shoulders}" fill="${col}"/><path d="M52 86 L60 104 L68 86Z" fill="#fbfaf6"/><path d="M50 88 L58 120 M70 88 L62 120" stroke="rgba(0,0,0,0.3)" stroke-width="2"/>${
        l.extra === "bowtie"
          ? `<path d="M53 89 L60 92 L67 89 L67 96 L60 93 L53 96Z" fill="#1f1a2e"/>`
          : l.extra === "tie"
            ? `<path d="M58 89 H62 L64 106 L60 110 L56 106Z" fill="#8b1d2c"/>`
            : ""
      }`;
    case "turtleneck":
      return `<path d="${shoulders}" fill="${col}"/><rect x="49" y="80" width="22" height="10" rx="4" fill="${col}" stroke="rgba(0,0,0,0.2)" stroke-width="1.5"/>`;
    case "shirt":
      return `<path d="${shoulders}" fill="${col}"/><path d="M52 86 L58 96 L60 90 L62 96 L68 86" fill="#fbfaf6" stroke="rgba(0,0,0,0.15)" stroke-width="1"/>`;
    case "sweater":
      return `<path d="${shoulders}" fill="${col}"/><path d="M50 86 C54 92 66 92 70 86" fill="none" stroke="rgba(0,0,0,0.2)" stroke-width="3"/>`;
    case "dress":
      return `<path d="${shoulders}" fill="${col}"/><path d="M48 86 C52 96 68 96 72 86" fill="${skinD}"/><path d="M46 88 C52 100 68 100 74 88" fill="none" stroke="#fbfaf6" stroke-width="3"/>`;
    default:
      return `<path d="${shoulders}" fill="${col}"/>`;
  }
}

function extra(l: Look): string {
  switch (l.extra) {
    case "pipe":
      return `<path d="M66 72 L78 76" stroke="#5a3a22" stroke-width="2.5" stroke-linecap="round"/><path d="M76 72 h7 v6 a3 3 0 0 1 -3 3 h-1 a3 3 0 0 1 -3 -3z" fill="#5a3a22"/>`;
    case "scroll":
      return `<g transform="translate(92 96) rotate(-20)"><rect x="-6" y="-12" width="12" height="24" rx="2" fill="#f3e6c4" stroke="#c9a24a" stroke-width="1.5"/><rect x="-8" y="-14" width="16" height="4" rx="2" fill="#c9a24a"/><rect x="-8" y="10" width="16" height="4" rx="2" fill="#c9a24a"/></g>`;
    case "quill":
      return `<path d="M96 80 C88 92 86 104 84 114" stroke="#555" stroke-width="1.5"/><path d="M96 80 C104 86 100 100 86 110 C90 100 90 90 96 80Z" fill="#fbfaf6" stroke="#ccc" stroke-width="1"/>`;
    default:
      return "";
  }
}

function face(l: Look, skin: string, skinD: string, hc: string): string {
  const woman = l.face === "woman";
  const browW = l.brows === "bushy" ? 4 : l.brows === "thin" ? 1.6 : 2.6;
  const browC = l.hairColor === "white" ? "#a9a39a" : HAIR[l.hairColor][1];
  const nose =
    l.nose === "big"
      ? `<path d="M60 52 C57 58 53 63 56 66 C58 68 62 68 64 66 C67 63 63 58 60 52Z" fill="${skinD}"/>`
      : l.nose === "snub"
        ? `<path d="M57 62 C58 58 62 58 63 62 C62 65 58 65 57 62Z" fill="${skinD}"/>`
        : l.nose === "long"
          ? `<path d="M60 50 C59 56 56 62 57 65 C59 67 62 66 62 64" fill="none" stroke="${skinD}" stroke-width="2.4" stroke-linecap="round"/>`
          : `<path d="M60 54 C59 58 57 62 58 64 C59 65.5 61 65.5 62 64" fill="none" stroke="${skinD}" stroke-width="2.2" stroke-linecap="round"/>`;
  const lashes = woman ? `<path d="M46 49 l-2 -2 M74 49 l2 -2" stroke="#1f1a3d" stroke-width="1.5" stroke-linecap="round"/>` : "";
  const mouthHidden = l.beard === "walrus";
  return `
    <ellipse cx="${HX}" cy="${HY}" rx="${woman ? 21 : 22.5}" ry="${woman ? 25 : 26.5}" fill="${skin}"/>
    <ellipse cx="37.5" cy="56" rx="4.5" ry="6" fill="${skin}"/><ellipse cx="82.5" cy="56" rx="4.5" ry="6" fill="${skin}"/>
    <ellipse cx="37.5" cy="56" rx="2" ry="3.4" fill="${skinD}"/><ellipse cx="82.5" cy="56" rx="2" ry="3.4" fill="${skinD}"/>
    <path d="M44 ${45 - (l.brows === "bushy" ? 1 : 0)} q6 -3.5 12 -0.5 M64 44.5 q6 -3 12 0.5" fill="none" stroke="${browC}" stroke-width="${browW}" stroke-linecap="round"/>
    <ellipse cx="50" cy="52" rx="4.3" ry="3.6" fill="#fff"/><ellipse cx="70" cy="52" rx="4.3" ry="3.6" fill="#fff"/>
    <circle cx="50.6" cy="52.4" r="2.3" fill="#1f1a3d"/><circle cx="70.6" cy="52.4" r="2.3" fill="#1f1a3d"/>
    <circle cx="51.3" cy="51.6" r="0.8" fill="#fff"/><circle cx="71.3" cy="51.6" r="0.8" fill="#fff"/>
    ${lashes}
    ${nose}
    <ellipse cx="45" cy="62" rx="4.5" ry="2.6" fill="rgba(230,110,110,${woman ? 0.35 : 0.2})"/><ellipse cx="75" cy="62" rx="4.5" ry="2.6" fill="rgba(230,110,110,${woman ? 0.35 : 0.2})"/>
    ${mouthHidden ? "" : `<path d="M53 72 Q60 ${woman ? 77 : 76} 67 72" fill="${woman ? "#c44d5e" : "none"}" stroke="#7a3b2e" stroke-width="2" stroke-linecap="round"/>`}
    ${hc ? "" : ""}`;
}

function glasses(l: Look): string {
  const w = l.glasses === "thick" ? 2.8 : 1.8;
  if (l.glasses === "round")
    return `<circle cx="50" cy="52" r="6.5" fill="rgba(255,255,255,0.15)" stroke="#2b2522" stroke-width="${w}"/><circle cx="70" cy="52" r="6.5" fill="rgba(255,255,255,0.15)" stroke="#2b2522" stroke-width="${w}"/><path d="M56.5 51 q3.5 -2 7 0 M43.5 51 L38 49 M76.5 51 L82 49" fill="none" stroke="#2b2522" stroke-width="${w}"/>`;
  if (l.glasses === "square" || l.glasses === "thick")
    return `<rect x="43" y="47" width="13" height="10" rx="2.5" fill="rgba(255,255,255,0.15)" stroke="#2b2522" stroke-width="${w}"/><rect x="64" y="47" width="13" height="10" rx="2.5" fill="rgba(255,255,255,0.15)" stroke="#2b2522" stroke-width="${w}"/><path d="M56 51 h8 M43 50 L38 49 M77 50 L82 49" fill="none" stroke="#2b2522" stroke-width="${w}"/>`;
  return "";
}

export function portraitSvg(l: Look): string {
  const [skin, skinD] = SKIN[l.skin];
  const [hc, hd] = HAIR[l.hairColor];
  const bg = l.bg ?? "#e9e3ff";
  const neck = `<path d="M51 74 L51 88 C55 92 65 92 69 88 L69 74Z" fill="${skinD}"/>`;
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
    <defs><clipPath id="pc"><circle cx="60" cy="60" r="60"/></clipPath></defs>
    <g clip-path="url(#pc)">
      <circle cx="60" cy="60" r="60" fill="${bg}"/>
      <circle cx="60" cy="60" r="44" fill="rgba(255,255,255,0.25)"/>
      <g transform="translate(60 66) scale(1.12) translate(-60 -62)">
      ${l.hat === "hood" ? hat(l) : ""}
      ${hairBack(l, hc, hd)}
      ${neck}
      ${outfit(l, skinD)}
      ${face(l, skin, skinD, hc)}
      ${beard(l, hc, hd)}
      ${hairFront(l, hc, hd)}
      ${glasses(l)}
      ${l.hat && l.hat !== "hood" ? hat(l) : ""}
      ${extra(l)}
      </g>
    </g>
  </svg>`;
}

/* Harnesslink race map: barrier speeds in, race map out. No dependencies.
 *
 *   RaceMap.isReady(runners)             true once every running horse has a barrier speed
 *   RaceMap.settle(runners, options)     barrier speeds -> lane and position for each horse
 *   RaceMap.html(data, options)          the map as an HTML string (works on a server too)
 *   RaceMap.render(element, data, options)  settle + draw into an element
 *   RaceMap.move(runners, no, lane, position)  an analyst's change; swaps if the spot is taken
 *
 * Works as a <script> (window.RaceMap), with require(), or imported by a bundler.
 * See README.md for the data each function takes.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RaceMap = factory();
})(typeof self !== "undefined" ? self : this, function () {
"use strict";

// ===================== 1. Barrier speeds -> settling positions =====================

// Every number that shapes the prediction. Speeds are first scaled 0 (slowest in
// the field) to 1 (fastest), so the costs below are shares of that range.
const DEFAULTS = {
  speedIs: "higher",   // "higher" = a bigger figure is faster (a rating); "lower" = a time in seconds
  start: "mobile",     // "mobile" or "standing"
  frontRow: 10,        // barriers on the front row; higher numbers are the second row
  gateCost: 0.06,      // lost for each gate further out (ground covered to cross)
  secondRowCost: 0.35, // lost for starting on the second row
  handicapCost: 0.02,  // lost per metre of handicap (standing starts)
  parkWithin: 0.35,    // the best one-wide horse this close to the leader sits in the death seat
  contestedWithin: 0.08, // two horses this close for the lead: the lead is "contested"
  leader: null,        // force a leader by number (for an alternative map)
};

const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const running = (r) => !r.scratched && !r.emergency;

function isReady(runners) {
  const field = (runners || []).filter(running);
  return field.length > 1 && field.every((r) => num(r.speed) !== null);
}

// Barrier as row and gate: 3, "3", "Fr3" (front row 3), "Sr2" (second row 2).
// With no barrier the saddlecloth number stands in for it.
function gateOf(r, frontRow) {
  const text = String(r.barrier ?? "").trim();
  const n = Number((text.match(/\d+/) || [])[0]) || Number(r.no) || 1;
  if (/^s/i.test(text)) return { row: 2, gate: !/\d/.test(text) && n > frontRow ? n - frontRow : n };
  if (/^f/i.test(text) || n <= frontRow) return { row: 1, gate: n };
  return { row: 2, gate: n - frontRow };
}

function settle(runners, options) {
  const o = { ...DEFAULTS, ...(options || {}) };
  const known = runners.filter((r) => running(r) && num(r.speed) !== null).map((r) => num(r.speed));
  const lo = Math.min(...known), hi = Math.max(...known);
  const scale = (v) => {
    if (v === null || !known.length) return 0; // no figure: treated as the slowest, and listed in "missing"
    if (hi === lo) return 0.5;
    const s = (v - lo) / (hi - lo);
    return o.speedIs === "lower" ? 1 - s : s;
  };
  const gateCost = o.start === "standing" ? o.gateCost / 2 : o.gateCost;

  const field = runners.filter(running).map((r) => {
    const { row, gate } = gateOf(r, o.frontRow);
    const cost = gateCost * (gate - 1);
    const early = scale(num(r.speed)) - cost - (row === 2 ? o.secondRowCost : 0) - (num(r.handicap) || 0) * o.handicapCost;
    return { r, row, gate, early, pegs: early - cost }; // pegs: the draw counts twice for a spot on the rail
  });
  const by = (k) => (a, b) => b[k] - a[k] || a.row - b.row || a.gate - b.gate;
  const spot = new Map();
  let leader = null, margin = null, rival = null;

  if (field.length) {
    // Leader: the best early figure off the front row, after the cost of the draw.
    const front = field.filter((x) => x.row === 1);
    const order = (front.length ? front : field).slice().sort(by("early"));
    leader = (o.leader !== null && field.find((x) => Number(x.r.no) === Number(o.leader))) || order[0];
    rival = order.find((x) => x !== leader) || null;
    margin = rival ? leader.early - rival.early : null;

    // The pegs: horses drawn inside the leader, and those following them out
    // from the second row. Then even the two lines up: short of half the field,
    // the next draws out drop in; over it, the widest of them go one-wide.
    const others = field.filter((x) => x !== leader);
    const inside = (x) => (x.row === 1 ? x.gate < leader.gate : x.gate <= leader.gate);
    const draw = (a, b) => a.gate - b.gate || a.row - b.row;
    const rail = others.filter(inside).sort(draw);
    const wide = others.filter((x) => !inside(x)).sort(draw);
    const half = Math.ceil(field.length / 2) - 1; // less the leader
    while (rail.length < half && wide.length) rail.push(wide.shift());
    while (rail.length > half + 1) wide.push(rail.pop());

    [leader, ...rail.sort(by("pegs"))].forEach((x, i) => spot.set(x.r, { lane: "rail", position: i + 1 }));
    wide.sort(by("early"));
    const parked = wide.length > 0 && leader.early - wide[0].early <= o.parkWithin;
    wide.forEach((x, i) => spot.set(x.r, { lane: "outside", position: i + (parked ? 1 : 2) }));
  }

  return {
    runners: runners.map((r) => {
      const s = spot.get(r);
      return { ...r, lane: s ? s.lane : "off", position: s ? s.position : null, settle: s ? posName(s.lane, s.position) : null };
    }),
    leader: leader ? leader.r.no : null,
    rival: rival ? rival.r.no : null,           // the next best for the lead: use as options.leader for an alternative map
    contested: margin !== null && margin <= o.contestedWithin,
    missing: runners.filter((r) => running(r) && num(r.speed) === null).map((r) => r.no),
  };
}

function move(runners, no, lane, position) {
  const me = runners.find((r) => Number(r.no) === Number(no));
  if (!me) return runners;
  const put = (r, l, p) => ({ ...r, lane: l, position: p, settle: l === "off" ? null : posName(l, p) });
  return runners.map((r) => {
    if (r === me) return put(r, lane, position);
    if (lane !== "off" && r.lane === lane && r.position === position) return put(r, me.lane, me.position);
    return r;
  });
}

// ===================== 2. The horse and sulky (as on harnesslink.com) =====================

const COATS = {
    bay: { hi: "#b8682f", lo: "#5e2c12", mid: "#7c3c19", far: "#4a220e", mane: "#1a110b", points: "#1d140e" },
    chestnut: { hi: "#d27a3a", lo: "#7f3a15", mid: "#a3511f", far: "#69300f", mane: "#9a4515", points: "#8a3f17" },
    baybrown: { hi: "#8e4f27", lo: "#3a1b0c", mid: "#5f2f15", far: "#2f160a", mane: "#140c08", points: "#160e09" },
    brown: { hi: "#7a4a2c", lo: "#2f170b", mid: "#4c2814", far: "#24120a", mane: "#120b07", points: "#140c08" },
    black: { hi: "#4e4540", lo: "#121010", mid: "#2a2422", far: "#0f0d0c", mane: "#0a0807", points: "#0b0908" },
    grey: { hi: "#e2ddd4", lo: "#8d867b", mid: "#b1aa9f", far: "#7a7368", mane: "#5d5750", points: "#5f5952" },
};
// Gradients the coats use; put once on the page.
const coatDefs = () => Object.entries(COATS)
    .map(([k, c]) => `<linearGradient id="hlrm-coat-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.hi}"/><stop offset="1" stop-color="${c.lo}"/></linearGradient>`)
    .join("");
// A steady coat for a horse with none chosen (mostly bays and browns, as in a real field).
const DEFAULT_COATS = ["bay", "baybrown", "bay", "brown", "chestnut", "bay", "black", "baybrown", "brown", "bay"];
function coatFor(name, chosen) {
    if (chosen && chosen in COATS)
        return chosen;
    let h = 0;
    for (const ch of name)
        h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return DEFAULT_COATS[h % DEFAULT_COATS.length];
}
// Pacing gait: legs on the same side move together. Keyframes: reach, support, push, fold.
const GAIT = {
    fore: { len: [15, 13, 5], k: [[40, 70, 60], [5, 0, 30], [-25, -35, -60], [35, -60, -80]] },
    hind: { len: [16, 14, 5], k: [[30, 10, 35], [-15, 5, 30], [-30, -30, -55], [15, -30, -60]] },
};
const ease = (f) => f * f * (3 - 2 * f);
function legAngles(kind, t) {
    t = ((t % 1) + 1) % 1;
    const k = GAIT[kind].k, s = Math.floor(t * 4), f = ease(t * 4 - s), a = k[s], b = k[(s + 1) % 4];
    return a.map((v, i) => v + (b[i] - v) * f);
}
function legPts(kind, t, x, y) {
    const ang = legAngles(kind, t), len = GAIT[kind].len, pts = [[x, y]];
    ang.forEach((d, i) => {
        const r = (d * Math.PI) / 180, p = pts[pts.length - 1];
        pts.push([p[0] + len[i] * Math.sin(r), p[1] + len[i] * Math.cos(r)]);
    });
    return pts;
}
const P = (p) => p.map((n) => n.toFixed(1)).join(" ");
function legSvg(pts, upper, lower) {
    return (`<path d="M${P(pts[0])} L${P(pts[1])}" stroke="${upper}" stroke-width="7"/>` +
        `<path d="M${P(pts[1])} L${P(pts[2])}" stroke="${lower}" stroke-width="3.9"/>` +
        `<path d="M${P(pts[2])} L${P(pts[3])}" stroke="${lower}" stroke-width="3.2"/>` +
        `<circle cx="${pts[3][0].toFixed(1)}" cy="${pts[3][1].toFixed(1)}" r="2.5" fill="#15110e"/>`);
}
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const safe = (c) => (/^#[0-9a-f]{3,8}$/i.test(c) || /^[a-z]+$/i.test(c) ? c : "#1d6fd8");
function rigSvg(coat, silk1, silk2, t) {
    const c = COATS[coat], s1 = safe(silk1), s2 = safe(silk2);
    const bob = Math.sin(t * Math.PI * 4) * 0.8;
    const nF = legPts("fore", t, 119, 45), nH = legPts("hind", t, 86, 45);
    const fF = legPts("fore", t + 0.5, 115, 44), fH = legPts("hind", t + 0.5, 82, 44);
    const hopA = mid(nF[1], nF[2]), hopB = mid(nH[1], nH[2]);
    const spokes = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((i) => {
        const a = (i * Math.PI) / 4 + t;
        return `M28 63 L${(28 + 14 * Math.cos(a)).toFixed(1)} ${(63 + 14 * Math.sin(a)).toFixed(1)}`;
    })
        .join(" ");
    return `<svg class="rig" viewBox="0 0 165 82" aria-hidden="true">
  <ellipse cx="88" cy="79" rx="70" ry="2.6" fill="#000" opacity=".16"/>
  <circle cx="35" cy="61" r="15" fill="#b9bfc7" stroke="#808893" stroke-width="2"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">${legSvg(fF, c.far, c.points)}${legSvg(fH, c.far, c.points)}</g>
  <g transform="translate(0 ${bob.toFixed(2)})">
    <path d="M78.5 32 C70 31 61 37 54 46 C63 42 70 40.5 80 37.5 Z" fill="${c.mane}"/>
    <path d="M80 31 C88 26 104 26 116 27 C122 22 128 15 134 10 C137 7 140 6 142 7 L144 2.5 L146 8 C150 12 154 19 156 24 C157.5 27.5 155 30 151 29 C146 27.5 141 25 137.5 24.5 C133 30 128 38 124 44 C122 48 118 49.5 114 48.5 C106 50 94 50 86 48 C82 49 77 48 75 44 C73 38 75 33 80 31 Z" fill="url(#hlrm-coat-${coat})"/>
    <path d="M86 30 C96 27.5 108 27.5 116 28.5 C108 31 96 32 86 33 Z" fill="#fff" opacity=".14"/>
    <path d="M115 27.5 C121 21.5 127 14.5 133.5 9.5 C136 7.5 139 6.5 141.5 7.5 C136 11 131 16 126 22 C122 26 119 28 115 29.5 Z" fill="${c.mane}"/>
    <circle cx="146.3" cy="14.6" r="2.6" fill="#15181d"/>
    <path d="M140.5 9 L149 25.5 M146 22.5 L154.5 24.8 M137.5 24.5 L141.5 10" stroke="#15181d" stroke-width="1.2" fill="none"/>
    <path d="M94 26.4 L106 26.4 L105.2 37.5 L94.8 37.5 Z" fill="#15181d"/>
    <path d="M100 37 L100 49 M105.5 31.5 L124 41" stroke="#15181d" stroke-width="2.1"/>
  </g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">${legSvg(nH, c.mid, c.points)}${legSvg(nF, c.mid, c.points)}</g>
  <path d="M${P(hopB)} L${P(hopA)}" stroke="#e9eef5" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M29 63 L32 44 M24 44 L39 44" stroke="#5b626c" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M34 45 C55 43 85 40.5 116 40" stroke="#c9ced6" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M51 29 Q45 10 29 3" stroke="#2b2f36" stroke-width=".8" fill="none"/>
  <path d="M52 29 C85 22 120 20 151 25.5" stroke="#2b2f36" stroke-width=".9" fill="none"/>
  <path d="M32 41 L47 35.5 L57.5 39.5" stroke="#f4f5f7" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M56.5 39 L61 41" stroke="#15181d" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M23 27 C23 21 30 19 34 22 L39 37 C36 41 31 43 28 42 Z" fill="${s1}" stroke="rgba(0,0,0,.25)" stroke-width=".6"/>
  <path d="M27 23 L36.5 38" stroke="${s2}" stroke-width="3"/>
  <path d="M31 25 L41 31 L51 29" stroke="${s1}" stroke-width="3.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M38.5 29.7 L41 31" stroke="${s2}" stroke-width="3.9" stroke-linecap="round"/>
  <circle cx="52" cy="29" r="1.9" fill="#f4f5f7"/>
  <circle cx="27.5" cy="16" r="6.3" fill="${s1}" stroke="rgba(0,0,0,.3)" stroke-width=".6"/>
  <path d="M22 13.2 C25 11.5 30 11 33.2 12.8" stroke="${s2}" stroke-width="2.3" fill="none"/>
  <path d="M31.5 15 L35.5 16.6 L31.5 18.6 Z" fill="#15181d"/>
  <circle cx="28" cy="63" r="15" fill="#eef1f4" stroke="#7b828c" stroke-width="2.4"/>
  <path d="${spokes}" stroke="#a3aab3" stroke-width=".9"/>
  <circle cx="28" cy="63" r="3.4" fill="#7b828c"/>
</svg>`;
}
// The standard name for a settling position.
const WORD = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function posName(lane, col) {
    if (lane === "rail")
        return col === 1 ? "Leader" : col === 2 ? "Trail" : `${cap(WORD[col] || String(col))} back on the pegs`;
    return col === 1 ? "Death seat" : col === 2 ? "One-one" : `One out, ${WORD[col - 1] || col - 1} back`;
}

// ===================== 3. Silks from a written description =====================

// Draws racing silks (the driver's jacket) from TAB's written description,
// e.g. "ROYAL BLUE, WHITE YOKE, ROYAL BLUE THREE NECK STARS". Used when TAB
// has no image for a runner (TAB drops them a few days after a meeting).
// It's an approximation: body colour, a second colour, one pattern, and the
// sleeve colour when the description names them.
const COLOURS = [
    [/royal blue/, "#1f3fbf"],
    [/navy|dark blue/, "#14244f"],
    [/sky blue|light blue|pale blue/, "#7ec3ef"],
    [/medium blue|mid blue/, "#2f6fd0"],
    [/denim/, "#3d5f8c"],
    [/aqua|turquoise|teal/, "#1fa7a7"],
    [/blue/, "#2456c7"],
    [/emerald|dark green|bottle green|hunter green/, "#11643a"],
    [/lime|fluoro green|lime green/, "#8fd13a"],
    [/green/, "#2e9a48"],
    [/maroon|burgundy|claret/, "#7a1f2b"],
    [/cerise|magenta|fuchsia/, "#d1267a"],
    [/pink/, "#f17fb0"],
    [/scarlet|red/, "#d32630"],
    [/orange|tangerine/, "#ef7a1a"],
    [/gold|amber/, "#d9a53a"],
    [/yellow|lemon/, "#f6d21b"],
    [/purple|violet|mauve|lilac|lavender/, "#6b2fa0"],
    [/brown|chocolate|tan|fawn|beige/, "#7a5230"],
    [/silver|grey|gray/, "#a9adb5"],
    [/black/, "#151515"],
    [/white|cream/, "#ffffff"],
];
function colourOf(text) {
    const t = text.toLowerCase();
    for (const [re, hex] of COLOURS)
        if (re.test(t))
            return hex;
    return null;
}
const PATTERNS = [
    [/quarter/, "quartered"],
    [/halves|halved/, "halves"],
    [/check|tartan/, "check"],
    [/chevron/, "chevrons"],
    [/hoop|band(?!s)/, "hoops"],
    [/stripe/, "stripes"],
    [/diamond/, "diamonds"],
    [/stars/, "stars"],
    [/\bstar\b/, "star"],
    [/spot|dot|disc/, "spots"],
    [/sash/, "sash"],
    [/cross|st andrew/, "cross"],
    [/braces/, "braces"],
    [/yoke/, "yoke"],
];
function parseSilk(description) {
    if (!description)
        return null;
    const parts = description.replace(/\(.*?\)/g, "").split(/,|&| and /i).map((s) => s.trim()).filter(Boolean);
    if (!parts.length)
        return null;
    const body = colourOf(parts[0]) || "#4a4e57";
    let second = null;
    let pattern = null;
    let sleeves = null;
    for (const p of parts.slice(1)) {
        const lower = p.toLowerCase();
        const c = colourOf(lower);
        if (/sleeve/.test(lower)) {
            if (c)
                sleeves = c;
            continue;
        }
        if (/cap|collar|cuff|seams/.test(lower))
            continue;
        if (!pattern)
            for (const [re, pat] of PATTERNS)
                if (re.test(lower)) {
                    pattern = pat;
                    break;
                }
        if (c && c !== body && !second)
            second = c;
    }
    // "BLACK, YELLOW FOUR DIAMONDS" — the pattern's colour is the second colour.
    second = second || (body === "#ffffff" ? "#151515" : "#ffffff");
    return { body, second, pattern, sleeves: sleeves || body, cap: second };
}
// SVG markup for a jacket 100 × 119 (TAB's images are 119 × 142).
function silkSvg(spec) {
    const { body, second, pattern, sleeves } = spec;
    // Stable id (same on the server and in the browser).
    let h = 0;
    for (const ch of `${body}${second}${pattern}${sleeves}`)
        h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const id = h.toString(36);
    const torso = "M30 18 L70 18 L78 32 L76 112 L24 112 L22 32 Z";
    let deco = "";
    switch (pattern) {
        case "stripes":
            deco = [30, 42, 54, 66].map((x) => `<rect x="${x}" y="10" width="6" height="110" fill="${second}"/>`).join("");
            break;
        case "hoops":
            deco = [38, 58, 78, 98].map((y) => `<rect x="0" y="${y}" width="100" height="9" fill="${second}"/>`).join("");
            break;
        case "diamonds":
            deco = [[50, 45], [38, 70], [62, 70], [50, 95]].map(([x, y]) => `<path d="M${x} ${y - 10} L${x + 8} ${y} L${x} ${y + 10} L${x - 8} ${y} Z" fill="${second}"/>`).join("");
            break;
        case "star":
            deco = star(50, 65, 18, second);
            break;
        case "stars":
            deco = [[38, 48], [62, 48], [50, 76], [38, 100], [62, 100]].map(([x, y]) => star(x, y, 8, second)).join("");
            break;
        case "spots":
            deco = [[38, 45], [62, 45], [50, 68], [38, 92], [62, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${second}"/>`).join("");
            break;
        case "sash":
            deco = `<path d="M26 22 L40 18 L78 104 L64 112 Z" fill="${second}"/>`;
            break;
        case "cross":
            deco = `<path d="M24 24 L34 18 L78 106 L68 112 Z M76 24 L66 18 L22 106 L32 112 Z" fill="${second}"/>`;
            break;
        case "chevrons":
            deco = [50, 80].map((y) => `<path d="M22 ${y - 14} L50 ${y} L78 ${y - 14} L78 ${y - 4} L50 ${y + 10} L22 ${y - 4} Z" fill="${second}"/>`).join("");
            break;
        case "quartered":
            deco = `<rect x="50" y="10" width="40" height="52" fill="${second}"/><rect x="10" y="62" width="40" height="60" fill="${second}"/>`;
            break;
        case "halves":
            deco = `<rect x="50" y="10" width="40" height="110" fill="${second}"/>`;
            break;
        case "check":
            deco = [0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3].map((c) => ((r + c) % 2 ? `<rect x="${22 + c * 14}" y="${18 + r * 19}" width="14" height="19" fill="${second}"/>` : ""))).join("");
            break;
        case "braces":
            deco = `<rect x="34" y="18" width="7" height="94" fill="${second}"/><rect x="59" y="18" width="7" height="94" fill="${second}"/>`;
            break;
        case "yoke":
            deco = `<path d="M22 18 L78 18 L78 40 L22 40 Z" fill="${second}"/>`;
            break;
        case "band":
            deco = `<rect x="0" y="60" width="100" height="14" fill="${second}"/>`;
            break;
        default:
            deco = "";
    }
    const edge = body === "#ffffff" || sleeves === "#ffffff" ? "#9aa0a8" : "rgba(0,0,0,.35)";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 119"><defs><clipPath id="t${id}"><path d="${torso}"/></clipPath></defs>
<path d="M30 18 L10 30 L4 70 L18 74 L24 46 Z" fill="${sleeves}" stroke="${edge}" stroke-width="1.5"/>
<path d="M70 18 L90 30 L96 70 L82 74 L76 46 Z" fill="${sleeves}" stroke="${edge}" stroke-width="1.5"/>
<path d="${torso}" fill="${body}"/><g clip-path="url(#t${id})">${deco}</g>
<path d="${torso}" fill="none" stroke="${edge}" stroke-width="1.5"/>
<path d="M40 18 Q50 28 60 18" fill="none" stroke="${edge}" stroke-width="1.5"/></svg>`;
}
function star(cx, cy, r, fill) {
    const pts = Array.from({ length: 10 }, (_, i) => {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    });
    return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
}
const silkDataUrl = (description) => {
    const spec = parseSilk(description);
    return spec ? `data:image/svg+xml;utf8,${encodeURIComponent(silkSvg(spec))}` : null;
};

// ===================== 4. The map =====================

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const heading = (i) => ["Lead", "2nd", "3rd"][i] || `${i + 1}th`;
const money = (n) => (!n ? null : n >= 1e6 ? `$${Number((n / 1e6).toFixed(2))}m` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);

// The silks picture in a name tag: the given image, else one drawn from the colours.
function tagSilk(r) {
  const drawn = silkDataUrl(r.colours || null);
  const img = drawn ? `<img class="tag-silk" src="${drawn}" alt="">` : "";
  return /^https?:/i.test(r.silkUrl || "") ? `<object class="tag-silk" data="${esc(r.silkUrl)}" type="image/png" aria-hidden="true">${img}</object>` : img;
}

function html(data, options) {
  const o = { assets: "img/", label: "Expected race map", ...(options || {}) };
  const race = data.race || {};
  const placed = [], taken = new Set();
  for (const r of data.runners || []) {
    const k = `${r.lane}:${r.position}`;
    if (!running(r) || (r.lane !== "rail" && r.lane !== "outside") || !(r.position > 0) || taken.has(k)) continue;
    taken.add(k);
    placed.push(r);
  }
  const cols = Math.max(4, ...placed.map((r) => r.position));
  const lane = (name, text) => {
    let h = `<div class="lane"><span class="lane-label">${text}</span>`;
    for (let c = cols; c >= 1; c--) {
      const r = placed.find((x) => x.lane === name && x.position === c);
      const spot = posName(name, c);
      if (!r) { h += `<div class="slot"><span class="pos">${spot}</span></div>`; continue; }
      const spec = parseSilk(r.colours || null);
      h += `<div class="slot filled"><div class="horse" role="img" aria-label="${esc(r.no)} ${esc(r.horse)}, ${spot}">` +
        rigSvg(coatFor(String(r.horse || ""), r.coat), spec ? spec.body : "#1d6fd8", spec ? spec.second : "#ffffff", ((Number(r.no) || 1) * 0.37) % 1) +
        `<span class="tag">${r.no ? `<span class="sc" aria-hidden="true"><span>${esc(r.no)}</span></span>` : ""}${tagSilk(r)}<span class="name" title="${esc(r.horse)}">${esc(r.horse)}</span></span></div></div>`;
    }
    return h + "</div>";
  };
  const a = esc(o.assets);
  const board = `<div class="board"><img class="mark" src="${a}mark.png" alt=""><img class="word" src="${a}word.png" alt="Harnesslink"></div>`;
  const when = [race.venue, race.date, race.time].filter(Boolean).map(esc).join(" | ");
  const meta = [
    race.distance ? `<div><b>${esc(race.distance)}m</b>${race.start ? `${esc(race.start)} start` : "distance"}</div>` : "",
    `<div><b>${placed.length}</b>runners</div>`,
    race.stakes ? `<div><b>${esc(money(Number(race.stakes)) || race.stakes)}</b>${esc(race.className || "stake")}</div>` : "",
  ].join("");
  return (
    `<div class="hl-rmp"><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${coatDefs()}</defs></svg><div class="rmap">` +
    `<header class="band"><img class="logo" src="${a}logo.jpg" alt="Harnesslink"><div class="title"><h3><small>${esc(o.label)}${when ? ` | ${when}` : ""}</small>` +
    `<span class="race">${race.no ? `R${esc(race.no)} ` : ""}${esc(race.name || "")}</span></h3></div><div class="meta">${meta}</div></header>` +
    `<div class="track-wrap"><div class="track" style="--cols:${cols}">` +
    `<div class="infield" aria-hidden="true">${board}<div class="board wide"><span class="tag-line">Race maps by <em>Harnesslink</em></span></div>${board}</div>` +
    `<div class="rail" aria-hidden="true"></div><div class="finish" aria-hidden="true"></div>` +
    `<div class="cols-head">${Array.from({ length: cols }, (_, i) => `<span>${heading(cols - 1 - i)}</span>`).join("")}</div>` +
    lane("rail", "Rail line") + lane("outside", "Outside line") +
    `</div></div></div><p class="map-cap">Expected settling positions, leader on the right.</p></div>`
  );
}

// Settle and draw. Runners that already have a lane (an analyst's saved map) are
// drawn as they are; pass { resettle: true } to work them out again.
// Returns the settled field, or null while barrier speeds are still missing.
function render(element, data, options) {
  const o = options || {};
  const saved = !o.resettle && (data.runners || []).some((r) => r.lane === "rail" || r.lane === "outside");
  if (!saved && !isReady(data.runners)) { element.innerHTML = ""; return null; }
  const map = saved ? { runners: data.runners, leader: null, rival: null, contested: false, missing: [] } : settle(data.runners, { start: /stand/i.test((data.race || {}).start || "") ? "standing" : "mobile", ...o });
  element.innerHTML = html({ ...data, runners: map.runners }, o);
  return map;
}

return { isReady, settle, move, html, render, posName, DEFAULTS };
});

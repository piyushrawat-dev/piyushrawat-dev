// Hero_Banner: the cinematic Neo-Tokyo title scene. Shows the display name (one
// display face, first name in paper white and surname in neon pink), a katana-stroke
// underline that cuts under the name, the vertical katakana, the tagline, and the
// themed scene (red sun with cut lines, radio tower, two-layer skyline with lit
// windows, two neon kanji signs, a cherry-blossom branch and a red seal at the end
// of the stroke). Every animation uses only transform / opacity / stroke-dashoffset,
// loops rain and petals seamlessly, flickers and blinks at <=3 flashes/sec, draws
// the stroke in 1.2s then holds, and freezes to a stroke-drawn static frame under
// reduced motion (Req 2.1-2.9, 12.1, 12.2, 12.3, 12.4, 12.6).\nimport type { FontSet } from "../text/fonts";
import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, animatedStyle, type RenderedAsset } from "./svg";
import { drawText, makeRng, round } from "./draw";
import { HERO_FILE, idOf } from "./filenames";

const W = 840;
const H = 300;

const STYLE = animatedStyle(
  `.stroke{stroke-dasharray:100;stroke-dashoffset:0;animation:stroke 1.2s ease-out forwards}` +
    `@keyframes stroke{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}` +
    `.rain{animation:rain 0.6s linear infinite}` +
    `@keyframes rain{from{transform:translateY(-24px)}to{transform:translateY(0)}}` +
    `.pt{opacity:0}` +
    `.pt0{animation:fall 7s linear 0s infinite}.pt1{animation:fall 9s linear 1.5s infinite}` +
    `.pt2{animation:fall 6s linear 0.7s infinite}.pt3{animation:fall 8s linear 2.2s infinite}` +
    `.pt4{animation:fall 10s linear 3s infinite}.pt5{animation:fall 7.5s linear 4s infinite}` +
    `@keyframes fall{0%{opacity:0;transform:translate(0,0) rotate(0deg)}12%{opacity:0.9}85%{opacity:0.9}100%{opacity:0;transform:translate(38px,250px) rotate(220deg)}}` +
    `.flk1{animation:flk1 4s linear infinite}` +
    `@keyframes flk1{0%{opacity:1}18%{opacity:1}22%{opacity:0.25}26%{opacity:1}62%{opacity:1}66%{opacity:0.3}70%{opacity:1}100%{opacity:1}}` +
    `.flk2{animation:flk2 3.3s linear infinite}` +
    `@keyframes flk2{0%{opacity:1}36%{opacity:1}40%{opacity:0.2}44%{opacity:1}100%{opacity:1}}` +
    `.blink{animation:blink 1.6s linear infinite}` +
    `@keyframes blink{0%{opacity:1}55%{opacity:1}62%{opacity:0.15}69%{opacity:1}100%{opacity:1}}`,
);

/** One silhouette layer of city buildings with scattered lit windows. */
function buildings(seed: number, yBase: number, fill: string, winColor: string, minH: number, maxH: number): string {
  const rng = makeRng(seed);
  let out = "";
  let x = -10;
  while (x < W + 10) {
    const bw = Math.round(28 + rng() * 46);
    const bh = Math.round(minH + rng() * (maxH - minH));
    const top = yBase - bh;
    out += `<rect x="${x}" y="${top}" width="${bw}" height="${bh}" fill="${fill}"/>`;
    // Lit windows.
    const cols = Math.max(1, Math.floor(bw / 14));
    const rows = Math.max(1, Math.floor(bh / 18));
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        if (rng() < 0.28) {
          const wx = round(x + 6 + c * 14);
          const wy = round(top + 8 + r * 18);
          out += `<rect x="${wx}" y="${wy}" width="4" height="6" fill="${winColor}" opacity="0.85"/>`;
        }
      }
    }
    x += bw + Math.round(4 + rng() * 10);
  }
  return out;
}

/** A cherry-blossom branch with a few blossoms in the top-left corner. */
function cherryBranch(): string {
  const petal = (cx: number, cy: number) =>
    `<g transform="translate(${cx} ${cy})">` +
    [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-6" rx="3.4" ry="6" fill="${PALETTE.pink}" transform="rotate(${a})"/>`).join("") +
    `<circle cx="0" cy="0" r="1.8" fill="${PALETTE.paper}"/></g>`;
  return (
    `<path d="M-6 8 C60 26 110 18 168 54 M60 24 C72 10 96 8 110 2 M120 30 C132 18 150 20 166 16" fill="none" stroke="#5A3A32" stroke-width="3"/>` +
    petal(44, 18) + petal(96, 8) + petal(150, 20) + petal(118, 2) + petal(70, 30)
  );
}

export function renderHeroBanner(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const b = new AssetBuilder({ id: idOf(HERO_FILE), filename: HERO_FILE, w: W, h: H, displayedWidth: W, animated: true, style: STYLE });
  b.background(PALETTE.ink);

  // Gradient-lit red sun with horizontal cut lines (defs use only local #ids).
  b.raw(
    `<defs><radialGradient id="sun" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="#FF5A66"/><stop offset="60%" stop-color="${PALETTE.red}"/><stop offset="100%" stop-color="#8E1E2A"/>` +
      `</radialGradient></defs>`,
  );
  const sunX = 660;
  const sunY = 118;
  const sunR = 78;
  b.raw(`<circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="url(#sun)"/>`);
  for (let i = 1; i <= 6; i += 1) {
    const yy = round(sunY - sunR + (i * (2 * sunR)) / 7);
    b.raw(`<rect x="${sunX - sunR}" y="${yy}" width="${2 * sunR}" height="4" fill="${PALETTE.ink}" opacity="0.85"/>`);
  }

  // Two-layer skyline with lit windows.
  b.raw(buildings(101, 300, "#0E1019", PALETTE.cyan, 70, 150));
  b.raw(buildings(202, 300, "#05060B", "#FFB84D", 40, 96));

  // Radio tower in front of the sun, with a blinking light at its top.
  const tx = 592;
  b.raw(
    `<path d="M${tx} 300 L${tx + 16} 70 L${tx + 32} 300" fill="none" stroke="#1B1E2A" stroke-width="3"/>` +
      `<path d="M${tx + 4} 240 L${tx + 28} 240 M${tx + 6} 200 L${tx + 26} 200 M${tx + 8} 160 L${tx + 24} 160 M${tx + 10} 120 L${tx + 22} 120" stroke="#1B1E2A" stroke-width="2"/>`,
  );
  b.raw(`<circle class="blink" cx="${tx + 16}" cy="66" r="5" fill="${PALETTE.red}"/>`);

  // Rain (seamless vertical loop).
  let rain = `<g class="rain">`;
  const rrng = makeRng(303);
  for (let c = 0; c < 46; c += 1) {
    const rx = round(c * 19 + rrng() * 10);
    for (let yy = -24; yy < H + 24; yy += 24) {
      rain += `<rect x="${rx}" y="${round(yy + rrng() * 8)}" width="1.5" height="12" fill="#2A5A6B" opacity="0.5"/>`;
    }
  }
  rain += `</g>`;
  b.raw(rain);

  // Cherry-blossom branch (top-left).
  b.raw(cherryBranch());

  // Falling sakura petals (seamless via opacity 0 at both ends).
  const petalBases = [
    [120, -10], [300, -40], [470, -20], [560, -60], [720, -30], [220, -70],
  ];
  petalBases.forEach(([px, py], i) => {
    b.raw(
      `<g transform="translate(${px} ${py})"><g class="pt pt${i}">` +
        [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-5" rx="3" ry="5.5" fill="${PALETTE.pink}" transform="rotate(${a})"/>`).join("") +
        `</g></g>`,
    );
  });

  // Neon kanji signs (irregular flicker), fully inside the banner.
  b.raw(`<rect x="532" y="22" width="40" height="84" rx="4" fill="#0B0D16" stroke="${PALETTE.pink}" stroke-width="1.5"/>`);
  drawText(b, { text: "浪人", font: fonts["shippori-mincho"], size: 30, x: 552, y: 32, fill: PALETTE.pink, vertical: true, informational: false, className: "flk1" });
  b.raw(`<rect x="754" y="186" width="34" height="56" rx="4" fill="#0B0D16" stroke="${PALETTE.cyan}" stroke-width="1.5"/>`);
  drawText(b, { text: "夜", font: fonts["shippori-mincho"], size: 28, x: 771, y: 198, fill: PALETTE.cyan, vertical: true, informational: false, className: "flk2" });
  // Display name: one display face, paper-white first name and pink surname.
  const nameX = 56;
  const nameSize = 44;
  const gap = 18;
  const firstW = drawText(b, { text: vm.identity.firstName, font: fonts["hero-display"], size: nameSize, x: nameX, y: 138, fill: PALETTE.paper, field: "identity.firstName", maxWidth: 440 });
  const surW = drawText(b, { text: vm.identity.surname, font: fonts["hero-display"], size: nameSize, x: round(nameX + firstW + gap), y: 138, fill: PALETTE.pink, field: "identity.surname", maxWidth: 440 - firstW - gap });
  // Katana stroke: a crisp line that cuts under the name, drawn once left to right,
  // ending in the red seal (hanko) that signs the name.
  const lineEnd = round(nameX + firstW + gap + surW);
  b.raw(`<path class="stroke" pathLength="100" d="M${nameX} 156 H${lineEnd}" fill="none" stroke="${PALETTE.pink}" stroke-width="6" stroke-linecap="round" opacity="0.28"/>`);
  b.raw(`<path class="stroke" pathLength="100" d="M${nameX} 156 H${lineEnd}" fill="none" stroke="${PALETTE.paper}" stroke-width="2" stroke-linecap="round"/>`);
  b.raw(`<rect x="${lineEnd + 14}" y="136" width="40" height="40" rx="5" fill="${PALETTE.red}"/>`);
  drawText(b, { text: "刃", font: fonts["shippori-mincho"], size: 26, x: lineEnd + 34, y: 164, fill: PALETTE.paper, anchor: "middle", informational: false });
  drawText(b, { text: vm.identity.tagline, font: fonts["jetbrains-mono"], size: 17, x: nameX + 2, y: 188, fill: PALETTE.cyan, field: "identity.tagline", maxWidth: 420 });
  // Vertical katakana down the right edge.
  drawText(b, { text: vm.identity.katakana, font: fonts["shippori-mincho"], size: 20, x: 818, y: 24, fill: PALETTE.pink, vertical: true, informational: false, field: "identity.katakana" });
  return b.build();
}

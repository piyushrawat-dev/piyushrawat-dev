// Footer_Banner: the closing message in Japanese and English, a setting red sun
// and a city-skyline silhouette, with seamless-loop falling sakura petals. The
// optional profile-view counter is placed below this banner by the README
// composer (Req 8.1, 8.2, 8.3, 8.4).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, animatedStyle, type RenderedAsset } from "./svg";
import { drawText, makeRng, round } from "./draw";
import { FOOTER_FILE, idOf } from "./filenames";

const W = 840;
const H = 200;

const STYLE = animatedStyle(
  `.pt{opacity:0}` +
    `.pt0{animation:ffall 7s linear 0s infinite}.pt1{animation:ffall 9s linear 1.8s infinite}` +
    `.pt2{animation:ffall 6.5s linear 0.9s infinite}.pt3{animation:ffall 8.5s linear 2.6s infinite}` +
    `.pt4{animation:ffall 10s linear 3.4s infinite}` +
    `@keyframes ffall{0%{opacity:0;transform:translate(0,0) rotate(0deg)}14%{opacity:0.85}82%{opacity:0.85}100%{opacity:0;transform:translate(30px,180px) rotate(200deg)}}`,
);

function skyline(seed: number, fill: string): string {
  const rng = makeRng(seed);
  let out = "";
  let x = -10;
  while (x < W + 10) {
    const bw = Math.round(30 + rng() * 44);
    const bh = Math.round(30 + rng() * 60);
    out += `<rect x="${x}" y="${150 - bh}" width="${bw}" height="${bh + 60}" fill="${fill}"/>`;
    x += bw + Math.round(3 + rng() * 8);
  }
  return out;
}

export function renderFooterBanner(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const b = new AssetBuilder({ id: idOf(FOOTER_FILE), filename: FOOTER_FILE, w: W, h: H, displayedWidth: W, animated: true, style: STYLE });
  b.background(PALETTE.ink);

  // Setting red sun at the horizon.
  b.raw(
    `<defs><radialGradient id="fsun" cx="50%" cy="40%" r="60%">` +
      `<stop offset="0%" stop-color="#FF5A66"/><stop offset="65%" stop-color="${PALETTE.red}"/><stop offset="100%" stop-color="#7C1A26"/>` +
      `</radialGradient></defs>`,
  );
  b.raw(`<circle cx="${W / 2}" cy="172" r="70" fill="url(#fsun)"/>`);
  for (let i = 1; i <= 5; i += 1) {
    const yy = round(108 + i * 12);
    b.raw(`<rect x="${W / 2 - 70}" y="${yy}" width="140" height="3.5" fill="${PALETTE.ink}" opacity="0.8"/>`);
  }

  // City-skyline silhouette along the bottom.
  b.raw(skyline(411, "#0D0F18"));
  b.raw(skyline(412, "#050609"));

  // Falling sakura petals.
  const bases = [[120, -10], [330, -40], [500, -20], [650, -50], [760, -30]];
  bases.forEach(([px, py], i) => {
    b.raw(
      `<g transform="translate(${px} ${py})"><g class="pt pt${i}">` +
        [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-5" rx="3" ry="5.5" fill="${PALETTE.pink}" transform="rotate(${a})"/>`).join("") +
        `</g></g>`,
    );
  });

  // Closing message in Japanese and English.
  drawText(b, { text: vm.closing.japanese, font: fonts["shippori-mincho"], size: 26, x: W / 2, y: 58, fill: PALETTE.paper, anchor: "middle", field: "closing.japanese" });
  drawText(b, { text: vm.closing.english, font: fonts["montserrat-light"], size: 18, x: W / 2, y: 90, fill: PALETTE.cyan, anchor: "middle", field: "closing.english" });

  return b.build();
}

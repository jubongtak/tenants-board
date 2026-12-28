// 다크모드 색 보정 CSS 생성기
// - src 의 JSX/JS 에서 Tailwind 색 클래스(bg-·text-·border- 등)를 찾아, html.dark 일 때 쓸 색을 규칙으로 만들어
//   src/styles/dark-theme.generated.css 에 씁니다. (새 색 클래스를 쓰면 `npm run gen:dark` 로 다시 생성)
// - 결과 CSS 는 레이어 밖(unlayered)이라 Tailwind 유틸리티보다 우선합니다. 라이트 모드에는 영향 없음.
// - .theme-keep 안쪽(체험 배너·카카오 버튼 등 브랜드 색 고정)은 제외합니다.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const OUT = join(SRC, 'styles', 'dark-theme.generated.css');

// Tailwind 기본 팔레트 값 (node_modules/tailwindcss/theme.css)
const themeCss = readFileSync(join(ROOT, 'node_modules', 'tailwindcss', 'theme.css'), 'utf8');
const palette = {};
for (const m of themeCss.matchAll(/--color-([a-z]+)-(\d+):\s*([^;]+);/g)) {
  (palette[m[1]] ||= {})[m[2]] = m[3].trim();
}
const NEUTRALS = new Set(['slate', 'gray', 'zinc', 'neutral', 'stone']);
const COLORS = Object.keys(palette);
const col = (family, shade) => palette[family]?.[shade];
const N = (shade) => col('slate', shade);
const mix = (color, pct) => (pct >= 100 ? color : `color-mix(in oklab, ${color} ${pct}%, transparent)`);

// 배경: 흰 표면 → 짙은 남색, 옅은 색조(50~200) → 같은 색의 반투명, 진한 단색(400~)은 그대로(흰 글자 버튼 유지)
function bgColor(family, shade) {
  if (family === 'white') return N(900);
  if (family === 'black') return null;
  if (NEUTRALS.has(family)) {
    const map = { 50: 950, 100: 800, 200: 700, 300: 600, 400: 500, 500: 500, 600: 500, 700: 600, 800: 700, 900: 700, 950: 800 };
    return N(map[shade]);
  }
  const pct = { 50: 13, 100: 18, 200: 26, 300: 38 }[shade];
  return pct ? mix(col(family, 500), pct) : null;
}
// 글자: 짙은 글자 → 밝게, 옅은 글자(색 배경 위 흰·밝은 글자)는 그대로
function textColor(family, shade) {
  if (family === 'white') return null;
  if (family === 'black') return N(100);
  if (NEUTRALS.has(family)) {
    // 400·300(흐린 보조 글자)은 어두운 배경에서 원래 색이 더 잘 보이므로 그대로 둠
    // (예전엔 500·600으로 더 어둡게 바꿔 대비가 3.7:1·1.4:1까지 떨어졌음 → WCAG 4.5:1 미달)
    const map = { 950: 100, 900: 100, 800: 200, 700: 300, 600: 400, 500: 400 };
    return map[shade] ? N(map[shade]) : null;
  }
  const map = { 950: 200, 900: 200, 800: 200, 700: 300, 600: 400, 500: 400 };
  return map[shade] ? col(family, map[shade]) : null;
}
// 테두리·구분선·링: 옅은 선 → 짙은 선, 옅은 색조 선 → 같은 색 반투명
function lineColor(family, shade) {
  if (family === 'white') return N(700);
  if (family === 'black') return null;
  if (NEUTRALS.has(family)) {
    const map = { 50: 800, 100: 800, 200: 700, 300: 600, 400: 500, 500: 500, 600: 500, 700: 500, 800: 400, 900: 300, 950: 300 };
    return N(map[shade]);
  }
  const pct = { 50: 28, 100: 32, 200: 42, 300: 55 }[shade];
  return pct ? mix(col(family, 500), pct) : null;
}

const UTIL = {
  bg: { kind: 'bg', css: (c) => `background-color: ${c}` },
  text: { kind: 'text', css: (c) => `color: ${c}` },
  border: { kind: 'line', css: (c) => `border-color: ${c}` },
  'border-t': { kind: 'line', css: (c) => `border-top-color: ${c}` },
  'border-b': { kind: 'line', css: (c) => `border-bottom-color: ${c}` },
  'border-l': { kind: 'line', css: (c) => `border-left-color: ${c}` },
  'border-r': { kind: 'line', css: (c) => `border-right-color: ${c}` },
  'border-x': { kind: 'line', css: (c) => `border-left-color: ${c}; border-right-color: ${c}` },
  'border-y': { kind: 'line', css: (c) => `border-top-color: ${c}; border-bottom-color: ${c}` },
  ring: { kind: 'line', css: (c) => `--tw-ring-color: ${c}` },
  'ring-offset': { kind: 'bg', css: (c) => `--tw-ring-offset-color: ${c}` },
  outline: { kind: 'line', css: (c) => `outline-color: ${c}` },
  divide: { kind: 'line', css: (c) => `border-color: ${c}`, child: ' > :not(:last-child)' },
  from: { kind: 'bg', css: (c) => `--tw-gradient-from: ${c}` },
  via: { kind: 'bg', css: (c) => `--tw-gradient-via: ${c}` },
  to: { kind: 'bg', css: (c) => `--tw-gradient-to: ${c}` },
  placeholder: { kind: 'text', css: (c) => `color: ${c}`, pseudo: '::placeholder' },
  decoration: { kind: 'text', css: (c) => `text-decoration-color: ${c}` },
  fill: { kind: 'text', css: (c) => `fill: ${c}` },
  stroke: { kind: 'text', css: (c) => `stroke: ${c}` },
};
const pick = { bg: bgColor, text: textColor, line: lineColor };

// 변형(variant) → 선택자 조각
const VARIANTS = {
  hover: { pseudo: ':hover' },
  focus: { pseudo: ':focus' },
  'focus-visible': { pseudo: ':focus-visible' },
  'focus-within': { pseudo: ':focus-within' },
  active: { pseudo: ':active' },
  disabled: { pseudo: ':disabled' },
  'read-only': { pseudo: ':read-only' },
  checked: { pseudo: ':checked' },
  'group-hover': { prefix: '.group:hover ' },
  file: { pseudo: '::file-selector-button' },
  sm: { media: '(width >= 40rem)' },
  md: { media: '(width >= 48rem)' },
  lg: { media: '(width >= 64rem)' },
};

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(jsx?|tsx?)$/.test(name)) acc.push(p);
  }
  return acc;
}
const utilNames = Object.keys(UTIL).sort((a, b) => b.length - a.length).join('|');
const colorNames = ['white', 'black', ...COLORS].join('|');
const TOKEN = new RegExp(
  `(?<![\\w-])((?:[a-z-]+:)*)(${utilNames})-(${colorNames})(?:-(\\d{2,3}))?(?:\\/(\\d{1,3}))?(?![\\w/-])`,
  'g'
);
const escapeClass = (s) => s.replace(/([:/.[\]%()#,])/g, '\\$1');

const rules = new Map(); // media -> Set(rule)
for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(TOKEN)) {
    const [token, variantStr, util, family, shade, op] = m;
    if (family !== 'white' && family !== 'black' && !shade) continue;
    const def = UTIL[util];
    const variants = variantStr ? variantStr.slice(0, -1).split(':') : [];
    if (variants.some((v) => !VARIANTS[v])) continue;
    let color = pick[def.kind](family, Number(shade));
    if (!color) continue;
    if (op) color = mix(color, Number(op));
    let pseudo = def.pseudo || '';
    let prefix = '';
    let media = '';
    for (const v of variants) {
      const vd = VARIANTS[v];
      if (vd.pseudo) pseudo = vd.pseudo + pseudo;
      if (vd.prefix) prefix = vd.prefix;
      if (vd.media) media = vd.media;
    }
    const sel = `html.dark ${prefix}.${escapeClass(token)}:not(:where(.theme-keep, .theme-keep *))${pseudo}${def.child || ''}`;
    const rule = `${sel} { ${def.css(color)}; }`;
    if (!rules.has(media)) rules.set(media, new Set());
    rules.get(media).add(rule);
  }
}

let out =
  '/* 자동 생성 파일: scripts/gen-dark-theme.mjs (npm run gen:dark). 직접 고치지 마세요. */\n' +
  '/* html.dark 일 때만 적용되는 색 보정. 라이트 모드에는 영향 없음. */\n';
const base = [...(rules.get('') || [])].sort();
out += base.join('\n') + '\n';
for (const [media, set] of rules) {
  if (!media) continue;
  out += `@media ${media} {\n  ${[...set].sort().join('\n  ')}\n}\n`;
}
// --check: 파일을 쓰지 않고, 새 색 클래스가 빠져 있으면 실패 (npm test 에서 사용)
if (process.argv.includes('--check')) {
  const stale = readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') !== out;
  if (stale) console.error('다크모드 색 규칙이 최신이 아닙니다. `npm run gen:dark` 를 실행하세요.');
  process.exit(stale ? 1 : 0);
}
writeFileSync(OUT, out);
console.log(`dark theme: ${[...rules.values()].reduce((n, s) => n + s.size, 0)} rules → ${OUT.replace(ROOT + '/', '')}`);

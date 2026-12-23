// pdf.js 보조 파일을 public/pdfjs 로 복사 (dev·build 전에 자동 실행, 저장소에는 넣지 않음)
// - cmaps: 글꼴을 넣지 않은 한글(CJK) PDF 표시용 · standard_fonts: 기본 글꼴
// - wasm: 스캔 PDF의 JBIG2·JPEG2000 이미지 해독용 · iccs: 색상 프로필
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'pdfjs-dist');
const dest = join(root, 'public', 'pdfjs');
const folders = ['cmaps', 'standard_fonts', 'wasm', 'iccs'];

if (!existsSync(src)) {
  console.warn('pdfjs-dist 가 설치되어 있지 않아 PDF 보조 파일 복사를 건너뜁니다.');
  process.exit(0);
}
rmSync(dest, { recursive: true, force: true });
for (const folder of folders) {
  const from = join(src, folder);
  if (existsSync(from)) cpSync(from, join(dest, folder), { recursive: true });
}
console.log(`PDF 보조 파일 복사 완료: public/pdfjs (${folders.join(', ')})`);

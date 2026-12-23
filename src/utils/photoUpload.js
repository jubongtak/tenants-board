// 계약·현장 사진 업로드 상한 및 브라우저 측 자동 압축
// - Storage 비용을 줄이기 위해 업로드 전에 긴 변 1600px / JPEG 품질 0.8 로 줄여서 올립니다.
// - 압축을 못 하는 형식(일부 브라우저의 HEIC 등)은 5MB 이하 원본만 그대로 올립니다.

export const PHOTO_MAX_ORIGINAL_BYTES = 15 * 1024 * 1024; // 원본 1장 최대 15MB
export const PHOTO_FALLBACK_MAX_BYTES = 5 * 1024 * 1024; // 압축 실패 시 원본 허용 한도 5MB
export const PHOTO_MAX_FILES_PER_UPLOAD = 10; // 한 번에 올리는 최대 장수
export const PHOTO_MAX_PER_UNIT = 30; // 호실당 최대 장수
export const PHOTO_MAX_DIMENSION = 1600; // 압축 후 긴 변 최대 px
export const PHOTO_JPEG_QUALITY = 0.8;
// 계약서·특약 분류에서만 PDF 허용 (압축 없이 원본 업로드, 사진과 합쳐 호실당 30개)
export const PDF_MAX_BYTES = 15 * 1024 * 1024; // PDF 1개 최대 15MB
export const PDF_ALLOWED_STAGE = 'contract';
export const PDF_LIMIT_GUIDE = `계약서·특약은 PDF도 가능 (1개당 ${PDF_MAX_BYTES / 1024 / 1024}MB 이하, 사진과 합쳐 호실당 최대 ${PHOTO_MAX_PER_UNIT}개)`;

export const PHOTO_LIMIT_GUIDE = `한 번에 최대 ${PHOTO_MAX_FILES_PER_UPLOAD}장 · 호실당 최대 ${PHOTO_MAX_PER_UNIT}장 · 1장당 원본 ${
  PHOTO_MAX_ORIGINAL_BYTES / 1024 / 1024
}MB 이하 (업로드 시 자동 압축)`;

function formatMb(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

export function isPdfFile(file) {
  if (file?.type) return file.type === 'application/pdf';
  return /\.pdf$/i.test(file?.name || '');
}

// 저장 경로(또는 표시용 값)가 PDF인지: 경로 끝 확장자로 구분 (DB 컬럼 추가 없음)
export function isPdfStoragePath(value) {
  return /\.pdf$/i.test(String(value || '').split(/[?#]/)[0]);
}

export function canUploadPdfForStage(stage) {
  return stage === PDF_ALLOWED_STAGE;
}

// 파일 선택 창 허용 형식 (계약서·특약일 때만 PDF 포함)
export function getInspectionAcceptAttr(stage) {
  return canUploadPdfForStage(stage) ? 'image/*,application/pdf,.pdf' : 'image/*';
}

export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))}KB`;
  return formatMb(n);
}

function isImageFile(file) {
  if (file?.type) return file.type.startsWith('image/');
  return /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(file?.name || '');
}

// 형식 정보가 비어 있거나 비표준인 원본 이미지의 형식을 확장자로 보정 (일부 기기의 HEIC 등)
// - 비워 두면 Storage에 application/octet-stream 으로 전달되어 버킷 허용 형식 제한에 막힘
const IMAGE_MIME_BY_EXTENSION = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  bmp: 'image/bmp',
};

function withImageMimeType(file) {
  if (file.type && file.type !== 'image/jpg') return file;
  const ext = (file.name || '').split('.').pop().toLowerCase();
  const type = file.type === 'image/jpg' ? 'image/jpeg' : IMAGE_MIME_BY_EXTENSION[ext];
  if (!type) return file;
  return new File([file], file.name, { type, lastModified: file.lastModified });
}

// 파일 선택 직후 검사: 장수·용량·형식. 문제가 있으면 error 문구를 돌려줍니다.
// - options.allowPdf: 계약서·특약 분류일 때 true (PDF 허용)
export function validatePhotoSelection(files, existingCount = 0, options = {}) {
  const list = Array.from(files || []);
  if (list.length === 0) return { error: '' };
  const allowPdf = Boolean(options.allowPdf);

  const pdfNotAllowed = !allowPdf ? list.find((f) => isPdfFile(f)) : null;
  if (pdfNotAllowed) {
    return { error: `PDF는 계약서·특약 분류에서만 올릴 수 있습니다. (${pdfNotAllowed.name})` };
  }
  const unsupported = list.find((f) => !isImageFile(f) && !(allowPdf && isPdfFile(f)));
  if (unsupported) {
    return {
      error: allowPdf
        ? `이미지 또는 PDF 파일만 올릴 수 있습니다. (${unsupported.name})`
        : `이미지 파일만 올릴 수 있습니다. (${unsupported.name})`,
    };
  }

  const tooLargePdf = list.find((f) => isPdfFile(f) && f.size > PDF_MAX_BYTES);
  if (tooLargePdf) {
    return {
      error: `PDF 1개는 ${formatMb(PDF_MAX_BYTES)} 이하만 올릴 수 있습니다. (${tooLargePdf.name}: ${formatMb(
        tooLargePdf.size
      )})`,
    };
  }

  if (list.length > PHOTO_MAX_FILES_PER_UPLOAD) {
    return {
      error: `한 번에 최대 ${PHOTO_MAX_FILES_PER_UPLOAD}장까지 올릴 수 있습니다. (선택 ${list.length}장)`,
    };
  }

  const remaining = Math.max(PHOTO_MAX_PER_UNIT - existingCount, 0);
  if (list.length > remaining) {
    return {
      error:
        remaining === 0
          ? `이 호실은 사진이 이미 ${PHOTO_MAX_PER_UNIT}장입니다. 필요 없는 사진을 삭제한 뒤 올려 주세요.`
          : `호실당 최대 ${PHOTO_MAX_PER_UNIT}장까지 저장할 수 있습니다. 지금은 ${remaining}장만 더 올릴 수 있습니다.`,
    };
  }

  const tooLarge = list.find((f) => !isPdfFile(f) && f.size > PHOTO_MAX_ORIGINAL_BYTES);
  if (tooLarge) {
    return {
      error: `사진 1장은 ${formatMb(PHOTO_MAX_ORIGINAL_BYTES)} 이하만 올릴 수 있습니다. (${tooLarge.name}: ${formatMb(
        tooLarge.size
      )})`,
    };
  }

  return { error: '' };
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode_failed'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

function toJpegName(name) {
  const base = (name || 'photo').replace(/\.[^.]+$/, '');
  return `${base}.jpg`;
}

// 업로드 직전 변환: 압축된 JPEG File 을 돌려주거나, 올릴 수 없으면 사용자 안내 문구로 Error 를 던집니다.
// PDF 내용 확인: 파일 첫 5바이트가 '%PDF-' 인지 (확장자만 바꾼 파일 차단)
async function hasPdfSignature(file) {
  try {
    const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    return String.fromCharCode(...head) === '%PDF-';
  } catch {
    return false;
  }
}

// PDF 업로드 직전 검사: 형식·용량·서명 확인 후 형식이 application/pdf 로 지정된 원본 File 반환
async function prepareInspectionPdf(file) {
  if (file.size > PDF_MAX_BYTES) {
    throw new Error(
      `PDF 1개는 ${formatMb(PDF_MAX_BYTES)} 이하만 올릴 수 있습니다. (${file.name}: ${formatMb(file.size)})`
    );
  }
  if (!(await hasPdfSignature(file))) {
    throw new Error(`올바른 PDF 파일이 아닙니다. 파일을 다시 확인해 주세요. (${file.name})`);
  }
  if (file.type === 'application/pdf') return file;
  return new File([file], file.name || 'document.pdf', { type: 'application/pdf', lastModified: Date.now() });
}

// - options.allowPdf: 계약서·특약 분류일 때 true. PDF는 압축하지 않고 원본 그대로 올림
export async function prepareInspectionPhoto(file, options = {}) {
  if (isPdfFile(file)) {
    if (!options.allowPdf) throw new Error(`PDF는 계약서·특약 분류에서만 올릴 수 있습니다. (${file?.name || ''})`);
    return prepareInspectionPdf(file);
  }
  if (!isImageFile(file)) throw new Error(`이미지 파일만 올릴 수 있습니다. (${file?.name || ''})`);
  if (file.size > PHOTO_MAX_ORIGINAL_BYTES) {
    throw new Error(
      `사진 1장은 ${formatMb(PHOTO_MAX_ORIGINAL_BYTES)} 이하만 올릴 수 있습니다. (${file.name}: ${formatMb(
        file.size
      )})`
    );
  }

  const fallback = () => {
    if (file.size <= PHOTO_FALLBACK_MAX_BYTES) return withImageMimeType(file);
    throw new Error(
      `이 사진(${file.name})은 자동 압축할 수 없는 형식이라 ${formatMb(
        PHOTO_FALLBACK_MAX_BYTES
      )} 이하만 올릴 수 있습니다. JPG로 저장한 뒤 다시 올려 주세요.`
    );
  };

  let img;
  try {
    img = await loadImage(file);
  } catch {
    return fallback();
  }

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) return fallback();

  const scale = Math.min(1, PHOTO_MAX_DIMENSION / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return fallback();
  // 투명 배경(PNG 등)이 검게 나오지 않도록 흰 배경을 먼저 칠함
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const blob = await canvasToBlob(canvas, PHOTO_JPEG_QUALITY);
  if (!blob) return fallback();

  // 이미 작은 JPEG 이라 압축본이 더 크면 원본 유지
  const isJpeg = /^image\/jpe?g$/i.test(file.type || '');
  if (isJpeg && scale === 1 && blob.size >= file.size) return withImageMimeType(file);

  return new File([blob], toJpegName(file.name), { type: 'image/jpeg', lastModified: Date.now() });
}

// 저장 경로용 확장자 (압축본은 jpg)
export function getPhotoExtension(file) {
  if (isPdfFile(file)) return 'pdf';
  const fromName = (file?.name || '').split('.').pop();
  return fromName && fromName !== file?.name ? fromName.toLowerCase() : 'jpg';
}

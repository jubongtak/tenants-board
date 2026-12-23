// 계약·현장 사진(Storage 'unit-inspections') 경로·조회 유틸
// - DB(unit_inspections.photo_url)에는 앞으로 "Storage 경로"만 저장합니다. 예: {소유자ID}/{호실ID}/move_in_..._0.jpg
// - 과거 행에 남아 있는 공개 URL(https://.../object/public/unit-inspections/{경로})도 경로로 변환해 함께 처리합니다.
// - 화면 표시는 1시간짜리 서명 URL(createSignedUrls)을 사용하고, 서명이 불가능한 전환 기간에만 공개 URL로 대체합니다.
import { db } from '../lib/dataClient';
import { isPdfStoragePath } from './photoUpload';

export const INSPECTION_BUCKET = 'unit-inspections';
export const SIGNED_URL_EXPIRES_IN = 60 * 60; // 1시간

const URL_PATH_MARKERS = [
  `/object/public/${INSPECTION_BUCKET}/`,
  `/object/sign/${INSPECTION_BUCKET}/`,
  `/object/authenticated/${INSPECTION_BUCKET}/`,
];

// DB 값(경로 또는 과거 공개 URL) → Storage 경로. 변환할 수 없으면 null
export function toInspectionStoragePath(storedValue) {
  const value = String(storedValue || '').trim();
  if (!value) return null;
  if (!/^[a-z]+:/i.test(value)) return value.replace(/^\/+/, '');
  if (!/^https?:/i.test(value)) return null;
  for (const marker of URL_PATH_MARKERS) {
    const idx = value.indexOf(marker);
    if (idx >= 0) {
      const rest = value.slice(idx + marker.length).split(/[?#]/)[0];
      try {
        return decodeURIComponent(rest);
      } catch {
        return rest;
      }
    }
  }
  return null;
}

// 사진 행 목록에 표시용 URL을 붙여 반환
// - photo_path: DB 저장 기준 경로 (수정·삭제에 사용)
// - photo_url: 화면 표시용 서명 URL (1시간 유효). 화면 컴포넌트는 기존처럼 photo_url만 사용
export async function attachSignedPhotoUrls(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const withPath = list.map((row) => ({
    ...row,
    photo_path: toInspectionStoragePath(row.photo_url),
  }));
  const paths = [...new Set(withPath.map((r) => r.photo_path).filter(Boolean))];

  const signedByPath = new Map();
  if (paths.length > 0) {
    const { data, error } = await db.storage
      .from(INSPECTION_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_EXPIRES_IN);
    if (!error && Array.isArray(data)) {
      data.forEach((item) => {
        if (item?.path && item?.signedUrl && !item.error) signedByPath.set(item.path, item.signedUrl);
      });
    }
  }

  // PDF: 내려받기용 서명 URL(download 옵션)과 용량(Storage 파일 정보)을 추가로 준비. 실패해도 열기는 가능
  const pdfPaths = paths.filter((p) => isPdfStoragePath(p));
  const downloadByPath = new Map();
  const sizeByPath = new Map();
  if (pdfPaths.length > 0) {
    const bucket = db.storage.from(INSPECTION_BUCKET);
    const { data, error } = await bucket.createSignedUrls(pdfPaths, SIGNED_URL_EXPIRES_IN, { download: true });
    if (!error && Array.isArray(data)) {
      data.forEach((item) => {
        if (item?.path && item?.signedUrl && !item.error) downloadByPath.set(item.path, item.signedUrl);
      });
    }
    if (typeof bucket.list === 'function') {
      const folders = [...new Set(pdfPaths.map((p) => p.split('/').slice(0, -1).join('/')))];
      await Promise.all(
        folders.map(async (folder) => {
          const { data: files, error: listError } = await bucket.list(folder, { limit: 1000 });
          if (listError || !Array.isArray(files)) return;
          files.forEach((f) => {
            const size = Number(f?.metadata?.size);
            if (f?.name && Number.isFinite(size)) sizeByPath.set(folder ? `${folder}/${f.name}` : f.name, size);
          });
        })
      );
    }
  }

  return withPath.map((row) => {
    if (row.photo_path && isPdfStoragePath(row.photo_path)) {
      const signed = signedByPath.get(row.photo_path) || null;
      return {
        ...row,
        is_pdf: true,
        photo_url: signed,
        download_url: downloadByPath.get(row.photo_path) || signed,
        file_size: sizeByPath.get(row.photo_path) ?? null,
      };
    }
    if (!row.photo_path) {
      // 경로를 알 수 없는 값은 원래 값을 그대로 표시 (예: 외부 이미지 주소)
      return row;
    }
    const signed = signedByPath.get(row.photo_path);
    if (signed) return { ...row, photo_url: signed };
    // 전환 기간(버킷이 아직 Public)에는 공개 URL로 대체 표시. Private 전환 후에는 이 주소가 열리지 않음
    const { data: publicData } = db.storage.from(INSPECTION_BUCKET).getPublicUrl(row.photo_path);
    return { ...row, photo_url: publicData?.publicUrl || null };
  });
}

// Storage 파일 삭제 (DB 행 삭제·사진 교체가 성공한 뒤 호출). 실패해도 화면 흐름은 막지 않음
export async function removeInspectionFiles(paths) {
  const targets = [...new Set((paths || []).filter(Boolean))];
  if (targets.length === 0) return { error: null };
  const { error } = await db.storage.from(INSPECTION_BUCKET).remove(targets);
  if (error && typeof console !== 'undefined') {
    console.warn('사진 파일 정리에 실패했습니다.', error.message || error);
  }
  return { error: error || null };
}

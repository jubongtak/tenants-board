import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, Search, X } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { showConfirm } from '../../utils/appDialog';
import DialogKeyboard from './DialogKeyboard';
import {
  loadDaumPostcode,
  pickPostcodeResult,
  appendBuildingSuffix,
} from '../../utils/daumPostcode';

// 실제 건물명 뒤에 붙는 짧은 단어 (예: 하늘타워 + 빌딩)
const BUILDING_PRESETS = ['지식산업센터', '상가', '빌딩', '오피스텔'];

export default function BuildingModal({
  showBuildingModal,
  newBuildingName,
  setNewBuildingName,
  newBuildingAddress,
  setNewBuildingAddress,
  savingBuilding,
  isFirstBuilding = false,
  onClose,
  onSubmit,
}) {
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');
  const [postcodeLoading, setPostcodeLoading] = useState(false);
  const postcodeContainerRef = useRef(null);
  const dialogRef = useRef(null);
  const nameInputRef = useRef(null); // 열릴 때 첫 포커스(건물 명칭)
  const nameRef = useRef(newBuildingName);
  useEffect(() => {
    nameRef.current = newBuildingName;
  }, [newBuildingName]);

  // 레이어 닫기: 상태를 직접 해제한다.
  // 우편번호 화면은 iframe 안에서 페이지를 이동해 그 이동도 history 에 쌓이므로,
  // 여기서 history.back() 을 쓰면 레이어 대신 iframe 만 뒤로 가 흰 화면이 남는다.
  const closePostcode = useCallback(() => {
    setPostcodeOpen(false);
  }, []);

  // 모바일 뒤로가기: 모달·페이지 대신 주소 검색 레이어만 닫히도록 처리
  useEffect(() => {
    if (!postcodeOpen) return undefined;
    const onPopState = () => {
      setPostcodeOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [postcodeOpen]);

  // 레이어(embed) 방식: 팝업 차단·인앱 웹뷰 문제를 피하기 위해 새 창 대신 모달 안에 표시
  useEffect(() => {
    if (!postcodeOpen) return undefined;
    let cancelled = false;
    loadDaumPostcode()
      .then((Postcode) => {
        if (cancelled || !postcodeContainerRef.current) return;
        setPostcodeLoading(false);
        new Postcode({
          width: '100%',
          height: '100%',
          oncomplete: (data) => {
            const { address, buildingName } = pickPostcodeResult(data);
            if (address) setNewBuildingAddress(address);
            if (buildingName) {
              const current = (nameRef.current || '').trim();
              if (!current) {
                setNewBuildingName(buildingName);
              } else if (current !== buildingName) {
                // 주소 검색 레이어를 먼저 닫은 뒤(뒤로가기 기록 정리) 화면 안 확인창으로 물어봄
                closePostcode();
                showConfirm({
                  title: '건물 명칭 바꾸기',
                  message: `건물 명칭을 '${buildingName}'(으)로 바꿀까요?\n(현재: ${current})`,
                  confirmLabel: '바꾸기',
                  cancelLabel: '그대로 두기',
                }).then((ok) => {
                  if (ok) setNewBuildingName(buildingName);
                });
                return;
              }
            }
            closePostcode();
          },
        }).embed(postcodeContainerRef.current);
      })
      .catch(() => {
        if (cancelled) return;
        setPostcodeLoading(false);
        setPostcodeError('주소 검색을 불러오지 못했습니다. 주소를 직접 입력해 주세요.');
        // 레이어를 열며 넣은 history 항목 정리 (뒤로가기가 헛돌지 않도록)
        closePostcode();
      });
    return () => {
      cancelled = true;
    };
  }, [postcodeOpen, setNewBuildingAddress, setNewBuildingName, closePostcode]);

  if (!showBuildingModal) return null;

  function openPostcode() {
    setPostcodeError('');
    setPostcodeLoading(true);
    window.history.pushState({ imdaecheckPostcode: true }, '');
    setPostcodeOpen(true);
  }

  function handleClose() {
    if (postcodeOpen) closePostcode();
    onClose();
  }

  function handleApplyPreset(preset) {
    setNewBuildingName((prev) => appendBuildingSuffix(prev, preset));
  }

  return (
    <div
      translate="no"
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={onSubmit}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="building-modal-title"
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl"
      >
        <DialogKeyboard
          dialogRef={dialogRef}
          onEscape={() => (postcodeOpen ? closePostcode() : handleClose())}
          busy={savingBuilding}
          initialFocusRef={nameInputRef}
        />
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-blue-600">{APP_NAME}</span>
            <h2 id="building-modal-title" className="text-lg font-bold text-slate-900">
              {isFirstBuilding ? '첫 관리 건물 등록' : '관리 건물 등록'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isFirstBuilding
                ? '건물 이름만 먼저 저장하면 바로 첫 호실·계약 등록으로 이어집니다.'
                : '새 건물 정보를 입력해 관리 목록에 추가하세요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            className="p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isFirstBuilding && (
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl text-xs">
            <div className="py-2 px-2.5 rounded-xl bg-white text-blue-700 font-bold shadow-xs ring-1 ring-blue-200 flex items-center justify-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] inline-flex items-center justify-center">
                1
              </span>
              <span>건물 정보</span>
            </div>
            <div className="py-2 px-2.5 rounded-xl text-slate-500 font-semibold flex items-center justify-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 text-[10px] inline-flex items-center justify-center">
                2
              </span>
              <span>첫 호실·계약</span>
            </div>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">건물 명칭 *</label>
            <input
              ref={nameInputRef}
              type="text"
              placeholder="예: 하늘타워 (예시)"
              value={newBuildingName}
              onChange={(e) => setNewBuildingName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div
              className="flex flex-nowrap gap-1.5 mt-2 overflow-x-auto pb-0.5"
              style={{ scrollbarWidth: 'none' }}
            >
              {BUILDING_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200/80 transition cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">주소 (선택)</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="예: 경기도 성남시 분당구..."
                value={newBuildingAddress}
                onChange={(e) => setNewBuildingAddress(e.target.value)}
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={openPostcode}
                className="shrink-0 min-h-[44px] inline-flex items-center gap-1 px-3 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white transition cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>주소 검색</span>
              </button>
            </div>
            {postcodeError && (
              <p role="alert" className="mt-1.5 text-[11px] font-medium text-rose-600">
                {postcodeError}
              </p>
            )}
          </div>

          {isFirstBuilding && (
            <div className="flex items-start gap-2 text-[11px] text-blue-800 bg-blue-50 border border-blue-100 px-3 py-2.5 rounded-xl leading-relaxed">
              <Building2 className="w-3.5 h-3.5 shrink-0 text-blue-600 mt-0.5" />
              <span>
                저장 직후 해당 건물이 자동 선택되며, 이어서 <strong>첫 호실(임대 중 또는 공실)</strong>을 바로 등록할 수 있습니다.
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={savingBuilding}
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {savingBuilding
              ? '등록 중...'
              : isFirstBuilding
              ? '건물 저장 후 첫 호실 등록하기'
              : '건물 저장하기'}
          </span>
        </button>
      </form>

      {postcodeOpen && !postcodeError && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="주소 검색"
          className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full max-w-md h-[85vh] sm:h-[560px] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <span className="text-sm font-bold text-slate-900">주소 검색</span>
              <button
                type="button"
                onClick={closePostcode}
                aria-label="주소 검색 닫기"
                className="p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {postcodeLoading && (
              <div className="px-4 py-6 text-xs text-slate-500 text-center">주소 검색 불러오는 중...</div>
            )}
            <div ref={postcodeContainerRef} className="flex-1 min-h-0" />
          </div>
        </div>
      )}
    </div>
  );
}
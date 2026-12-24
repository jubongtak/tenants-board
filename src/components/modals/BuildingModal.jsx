import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, Search, X } from 'lucide-react';
import { APP_NAME } from '../../lib/supabase';
import { showConfirm } from '../../utils/appDialog';
import DialogKeyboard from './DialogKeyboard';
import useBackLayer from '../../hooks/useBackLayer';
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
  isEdit = false, // 건물 · 호실 관리에서 기존 건물의 명칭·주소를 고칠 때
  onClose,
  onSubmit,
}) {
  const [postcodeOpen, setPostcodeOpen] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');
  const [postcodeLoading, setPostcodeLoading] = useState(false);
  const postcodeContainerRef = useRef(null);
  const dialogRef = useRef(null);
  const searchButtonRef = useRef(null); // 열릴 때 첫 포커스(주소 검색)
  const nameInputRef = useRef(null);
  const nameRef = useRef(newBuildingName);
  // 마지막 주소 검색 결과 { address, buildingName }: 자동으로 넣은 명칭인지 구분하고 안내 문구를 고르는 데 사용
  const [lookup, setLookup] = useState(null);
  const autoNameRef = useRef('');
  useEffect(() => {
    nameRef.current = newBuildingName;
  }, [newBuildingName]);

  // 레이어 닫기: 상태를 직접 해제한다.
  // 우편번호 화면은 iframe 안에서 페이지를 이동해 그 이동도 history 에 쌓이므로,
  // 여기서 history.back() 을 쓰면 레이어 대신 iframe 만 뒤로 가 흰 화면이 남는다.
  // 포커스는 레이어를 연 [주소 검색] 버튼으로 되돌림 (레이어 안을 누른 뒤 닫으면 BODY 로 빠지던 문제).
  const closePostcode = useCallback(() => {
    searchButtonRef.current?.focus();
    setPostcodeOpen(false);
  }, []);

  // 모바일 뒤로가기: 모달·페이지 대신 주소 검색 레이어만 닫히도록 처리 (창 위에 겹친 층으로 등록)
  useBackLayer(postcodeOpen, closePostcode);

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
            setLookup({ address, buildingName });
            const current = (nameRef.current || '').trim();
            // 비어 있거나 앞선 검색에서 자동으로 넣은 그대로면 새 주소 기준으로 바꿈 (직접 고친 명칭은 유지)
            // 수정 모드에서는 기존 명칭을 지키기 위해 빈 칸일 때만 채움
            const canReplace = !current || (!isEdit && current === autoNameRef.current);
            autoNameRef.current = buildingName;
            if (!buildingName) {
              if (canReplace) {
                setNewBuildingName('');
                // 건물 명칭이 없는 주소: 바로 직접 입력할 수 있게 명칭 칸으로 이동
                setTimeout(() => nameInputRef.current?.focus(), 0);
              }
            } else {
              if (canReplace) {
                setNewBuildingName(buildingName);
              } else if (!isEdit && current !== buildingName) {
                // 주소 검색 레이어를 먼저 닫은 뒤 화면 안 확인창으로 물어봄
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
        closePostcode();
      });
    return () => {
      cancelled = true;
    };
  }, [postcodeOpen, setNewBuildingAddress, setNewBuildingName, closePostcode, isEdit]);

  if (!showBuildingModal) return null;

  function openPostcode() {
    setPostcodeError('');
    setPostcodeLoading(true);
    setPostcodeOpen(true);
  }

  function handleClose() {
    if (postcodeOpen) closePostcode();
    onClose();
  }

  // 주소·명칭을 고치거나 창을 비우면 지난 검색 안내는 저절로 사라짐
  const trimmedName = newBuildingName.trim();
  const isLookupCurrent = Boolean(lookup?.address) && lookup.address === newBuildingAddress;
  const nameHint =
    isLookupCurrent && lookup.buildingName && trimmedName === lookup.buildingName
      ? '주소에서 찾은 건물 명칭을 넣었습니다. 다르면 직접 고쳐 주세요.'
      : isLookupCurrent && !lookup.buildingName && !trimmedName
      ? '이 주소에는 등록된 건물 명칭이 없습니다. 직접 입력해 주세요.'
      : '';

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
          inputValue={[newBuildingName, newBuildingAddress]}
          initialFocusRef={searchButtonRef}
        />
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-sm font-semibold text-blue-600">{APP_NAME}</span>
            <h2 id="building-modal-title" className="text-lg font-bold text-slate-900">
              {isEdit ? '건물 정보 수정' : isFirstBuilding ? '첫 관리 건물 등록' : '관리 건물 등록'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {isEdit
                ? '건물 명칭과 주소를 고칠 수 있습니다. 주소를 검색해도 입력된 명칭은 바뀌지 않습니다.'
                : isFirstBuilding
                ? '주소를 검색하면 건물 명칭이 자동으로 채워집니다. 저장하면 바로 첫 호실·계약 등록으로 이어집니다.'
                : '주소를 검색하면 건물 명칭이 자동으로 채워집니다.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isFirstBuilding && (
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl text-sm">
            <div className="py-2 px-2.5 rounded-xl bg-white text-blue-700 font-bold shadow-xs ring-1 ring-blue-200 flex items-center justify-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[13px] inline-flex items-center justify-center">
                1
              </span>
              <span>건물 정보</span>
            </div>
            <div className="py-2 px-2.5 rounded-xl text-slate-500 font-semibold flex items-center justify-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-200 text-slate-600 text-[13px] inline-flex items-center justify-center">
                2
              </span>
              <span>첫 호실·계약</span>
            </div>
          </div>
        )}

        <div className="space-y-3 text-[15px]">
          <div>
            <label htmlFor="new-building-address" className="block font-semibold text-slate-700 mb-1">
              주소 (선택)
            </label>
            <div className="flex gap-1.5">
              <input
                id="new-building-address"
                type="text"
                placeholder="예: 경기도 성남시 분당구..."
                value={newBuildingAddress}
                onChange={(e) => setNewBuildingAddress(e.target.value)}
                className="min-h-[44px] flex-1 min-w-0 px-3.5 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                ref={searchButtonRef}
                type="button"
                onClick={openPostcode}
                className="shrink-0 min-h-[44px] inline-flex items-center gap-1 px-3 rounded-xl text-sm font-bold bg-slate-800 hover:bg-slate-900 text-white transition cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>주소 검색</span>
              </button>
            </div>
            {postcodeError && (
              <p role="alert" className="mt-1.5 text-[13px] font-medium text-rose-600">
                {postcodeError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="new-building-name" className="block font-semibold text-slate-700 mb-1">
              건물 명칭 *
            </label>
            <input
              id="new-building-name"
              aria-describedby="new-building-name-hint"
              ref={nameInputRef}
              type="text"
              placeholder="예: 하늘타워 (예시)"
              value={newBuildingName}
              onChange={(e) => setNewBuildingName(e.target.value)}
              required
              className="min-h-[44px] w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p
              id="new-building-name-hint"
              role="status"
              className={nameHint ? 'mt-1.5 text-[13px] font-medium text-blue-700' : ''}
            >
              {nameHint}
            </p>
            <div
              className="flex flex-nowrap gap-1.5 mt-2 overflow-x-auto pb-0.5"
              style={{ scrollbarWidth: 'none' }}
            >
              {BUILDING_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="min-h-[44px] shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[13px] font-medium bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200/80 transition cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {isFirstBuilding && (
            <div className="flex items-start gap-2 text-[13px] text-blue-800 bg-blue-50 border border-blue-100 px-3 py-2.5 rounded-xl leading-relaxed">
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
          className="w-full min-h-[44px] py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:hover:bg-slate-300 disabled:text-slate-700 text-white text-[15px] font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {isEdit
              ? savingBuilding
                ? '저장 중...'
                : '수정 내용 저장'
              : savingBuilding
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
              <span className="text-[15px] font-bold text-slate-900">주소 검색</span>
              <button
                type="button"
                onClick={closePostcode}
                aria-label="주소 검색 닫기"
                className="min-w-[44px] inline-flex items-center justify-center min-h-[44px] p-2 text-slate-500 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {postcodeLoading && (
              <div className="px-4 py-6 text-sm text-slate-500 text-center">주소 검색 불러오는 중...</div>
            )}
            <div ref={postcodeContainerRef} className="flex-1 min-h-0" />
          </div>
        </div>
      )}
    </div>
  );
}
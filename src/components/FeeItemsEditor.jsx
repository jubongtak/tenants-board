// 월 관리비 항목별 내역 (호실 추가·호실 상세 공용)
// - 기본은 접힌 상태: [+ 항목별 내역 추가]를 누른 호실만 펼침
// - 항목이 1개 이상이면 총액은 부모 화면에서 잠기고 항목 합계로 자동 계산됨
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { showConfirm } from '../utils/appDialog';
import { formatAmountInput, parseAmountInput, AMOUNT_INPUT_PROPS } from '../utils/amountInput';
import { FEE_ITEMS_MAX, FEE_ITEM_NAME_MAX, sumFeeItems } from '../utils/feeItems';

// '달마다 변동' 항목인데 이 달 금액이 아직 0원
const needsAmount = (item) => Boolean(item.is_variable) && !(Number(item.amount) > 0);

export default function FeeItemsEditor({
  items = [],
  onChange,
  noticeEnabled = false,
  onNoticeChange,
  canEdit = true,
  currentTotal = 0,
  breakdownUnknown = false,
}) {
  const [open, setOpen] = useState(items.length > 0);
  const hasItems = items.length > 0;

  // 보기 전용(뷰어): 항목이 있을 때만 목록 표시
  if (!canEdit) {
    if (!hasItems) return null;
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1" aria-label="관리비 항목별 내역">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between gap-2 text-sm text-slate-700">
            <span className="truncate">
              {item.name}
              {item.is_variable && <span className="ml-1 text-[13px] text-slate-500">(달마다 변동)</span>}
            </span>
            <span className="tabular-nums font-semibold whitespace-nowrap">
              {formatAmountInput(item.amount || 0)}원{!breakdownUnknown && needsAmount(item) && ' · 확인 필요'}
            </span>
          </div>
        ))}
        {noticeEnabled && <p className="text-[13px] text-slate-500">안내 문자에 항목별 내역 포함</p>}
      </div>
    );
  }

  function updateItem(idx, patch) {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  }

  function addItem() {
    if (items.length >= FEE_ITEMS_MAX) return;
    onChange([...items, { name: '', amount: '', is_variable: false }]);
  }

  function openEditor() {
    setOpen(true);
    // 첫 항목은 지금 총액으로 시작해 합계가 갑자기 바뀌지 않게 함
    if (!hasItems) onChange([{ name: '기본 관리비', amount: Number(currentTotal || 0), is_variable: false }]);
  }

  async function clearToTotal() {
    const ok = await showConfirm({
      title: '항목 지우고 총액만 쓰기',
      message: `항목별 내역을 지우고 총액만 직접 입력할까요?\n지금 합계 ${formatAmountInput(sumFeeItems(items))}원은 총액 칸에 그대로 남고, 지난달 고지 내역은 남습니다.`,
      confirmLabel: '항목 지우기',
    });
    if (!ok) return;
    onChange([]);
    onNoticeChange(false);
    setOpen(false);
  }

  if (!open && !hasItems) {
    return (
      <button
        type="button"
        onClick={openEditor}
        className="min-h-[44px] inline-flex items-center gap-1 px-2 text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>항목별 내역 추가</span>
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-2" aria-label="관리비 항목별 내역">
      <p className="text-[13px] font-semibold text-slate-600">항목별 내역</p>
      {breakdownUnknown && (
        <p data-testid="fee-breakdown-unknown" className="text-[13px] text-slate-600 break-keep">
          이 달 청구에는 항목별 내역이 없어 지금 계약 항목을 보여 드려요. 금액을 고치면 이 달 청구에는 고친 차액만 반영돼요.
        </p>
      )}
      {items.map((item, idx) => (
        <div key={idx} className="space-y-1 rounded-md bg-white border border-slate-200 p-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              aria-label={`관리비 항목 ${idx + 1} 이름`}
              placeholder="항목 이름 (예: 전기)"
              maxLength={FEE_ITEM_NAME_MAX}
              value={item.name}
              onChange={(e) => updateItem(idx, { name: e.target.value })}
              className="min-h-[44px] min-w-0 flex-1 px-2.5 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg"
            />
            <input
              {...AMOUNT_INPUT_PROPS}
              aria-label={`관리비 항목 ${idx + 1} 금액 (원)`}
              placeholder="0"
              value={formatAmountInput(item.amount)}
              onChange={(e) => updateItem(idx, { amount: parseAmountInput(e.target.value) })}
              className="min-h-[44px] w-28 shrink-0 px-2.5 py-2 text-base text-right tabular-nums bg-slate-50 border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              aria-label={`관리비 항목 ${idx + 1} 삭제`}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-red-600 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <label className="min-h-[44px] flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(item.is_variable)}
              onChange={(e) => updateItem(idx, { is_variable: e.target.checked })}
              className="w-4 h-4 shrink-0 rounded text-blue-600"
            />
            <span className="text-[13px] text-slate-600 break-keep">
              달마다 변동 (전기·수도 등)
              <span className="block text-slate-500">다음 달엔 이름만 남고 금액은 0원</span>
            </span>
          </label>
          {!breakdownUnknown && needsAmount(item) && (
            <p data-testid="fee-item-pending" className="px-1 text-[13px] font-semibold text-amber-800 break-keep">
              확인 필요 · 이 달 금액을 입력해 주세요
            </p>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={addItem}
          disabled={items.length >= FEE_ITEMS_MAX}
          className="min-h-[44px] inline-flex items-center gap-1 px-2.5 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{items.length >= FEE_ITEMS_MAX ? `최대 ${FEE_ITEMS_MAX}개` : '항목 추가'}</span>
        </button>
        {hasItems && (
          <button
            type="button"
            onClick={clearToTotal}
            className="min-h-[44px] px-2.5 text-sm font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer"
          >
            항목 지우고 총액만 쓰기
          </button>
        )}
      </div>
      {hasItems && (
        <label className="min-h-[44px] flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(noticeEnabled)}
            onChange={(e) => onNoticeChange(e.target.checked)}
            className="w-5 h-5 shrink-0 rounded text-blue-600"
          />
          <span className="text-sm font-medium text-slate-600">안내 문자에 항목별 내역 포함</span>
        </label>
      )}
    </div>
  );
}

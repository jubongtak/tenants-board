// 선청구(pre_billing) 계약의 당월 청구·입금 상태 (카드·리스트 보기 공통)
export function getCardPreBillingState(lease, payment, year, month, todayStr) {
  if (!lease || lease.invoice_timing !== 'pre_billing') return null;

  const rawDay = Number(lease.invoice_issue_day || 10);
  const lastDay = new Date(year, month, 0).getDate();
  const issueDay = Math.min(Math.max(rawDay, 1), lastDay);
  const mm = String(month).padStart(2, '0');
  const dd = String(issueDay).padStart(2, '0');
  const dueDateStr = `${year}-${mm}-${dd}`;

  const isBilled = payment?.tax_invoice_status === 'issued';
  const isPaid = Boolean(payment?.is_paid);
  const isDueOrToday = !isBilled && todayStr >= dueDateStr;
  const isOverdueIssue = !isBilled && todayStr > dueDateStr;

  let overdueIssueDays = 0;
  if (isOverdueIssue) {
    const msPerDay = 1000 * 60 * 60 * 24;
    overdueIssueDays = Math.max(
      1,
      Math.floor(
        (new Date(`${todayStr}T00:00:00`).getTime() - new Date(`${dueDateStr}T00:00:00`).getTime()) /
          msPerDay
      )
    );
  }

  return {
    issueDay,
    isBilled,
    isPaid,
    isDueOrToday,
    isOverdueIssue,
    overdueIssueDays,
    awaitingMonthEndPayment: isBilled && !isPaid,
  };
}

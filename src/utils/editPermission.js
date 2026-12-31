// 건물별 수정 권한과 저장 결과 판단

// 내 건물이거나 업무 대행(staff)인 건물만. 조회 전용(viewer) 건물은 제외
export function getEditableBuildings(buildings, memberships, userId) {
  if (!userId) return [];
  return buildings.filter(
    (b) =>
      b.user_id === userId ||
      memberships.some((m) => m.building_id === b.id && m.member_user_id === userId && m.role === 'staff')
  );
}

export const NOTHING_SAVED_MESSAGE =
  '저장되지 않았습니다. 수정 권한이 없거나 이미 삭제된 기록일 수 있습니다. 새로고침한 뒤 다시 확인해 주세요.';

// 저장됐으면 '', 아니면 안내 문구. 권한이 없는 행은 서버가 오류 없이 0건으로 답하므로 count도 확인
// (체험 모드는 count를 주지 않으므로 0일 때만 실패로 봄)
export function getSaveFailure({ error, count }, errorMessage) {
  if (error) return errorMessage;
  return count === 0 ? NOTHING_SAVED_MESSAGE : '';
}

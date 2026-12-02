/**
 * 광고(카카오 애드핏)를 보여도 되는지.
 * 학교 모드는 미성년 학생이 쓰므로 광고·상업 링크를 보이지 않는 약속을 지킨다(처리방침·설명서에 안내함):
 * - 학교 모드 학생 계정(…@bookking.local)에게는 어디서도 보이지 않는다
 * - 학교 모드 그룹을 보고 있을 때는 선생님에게도 보이지 않는다
 */
export function canShowAds(
  user: { email: string | null },
  currentGroup: { classroomMode: boolean } | null | undefined
) {
  if ((user.email ?? "").toLowerCase().endsWith("@bookking.local")) return false;
  return !currentGroup?.classroomMode;
}

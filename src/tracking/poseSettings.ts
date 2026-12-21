export const UPPER_BODY_TRACKING_SETTINGS = {
  // 어깨 랜드마크를 신뢰할 최소 visibility 점수입니다.
  minShoulderVisibility: 0.15,
  // 허리 위 구도에서 상체 길이를 어깨 폭 기준으로 추정합니다.
  torsoHeightToShoulderWidth: 0.85,
  // 추정 허리선 폭을 어깨 폭 대비 비율로 정합니다.
  waistWidthToShoulderWidth: 0.78,
  // 얼굴 추적과 함께 실행하므로 초당 최대 10회로 제한합니다.
  minInferenceIntervalMs: 100,
  // 검출이 잠깐 끊겨도 윤곽이 깜빡이지 않도록 마지막 위치를 잠시 유지합니다.
  poseLossGraceMs: 600,
  // 움직임을 부드럽게 보정하되 상체 반응이 늦지 않도록 조정합니다.
  smoothingAlpha: 0.38,
} as const

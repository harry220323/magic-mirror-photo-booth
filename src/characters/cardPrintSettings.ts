// 실제 프린터에서 시험할 기본 카드 크기입니다. 프린터 규격에 맞춰 이 값을 조정합니다.
export const CARD_PRINT_SIZE_MM = {
  width: 63,
  height: 88,
} as const

// PNG 저장은 300dpi 인쇄 품질을 기준으로 출력 픽셀과 PNG 해상도 정보를 맞춥니다.
export const CARD_EXPORT_DPI = 300

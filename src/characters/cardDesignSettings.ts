// SVG 좌표 10단위가 실물 1mm입니다. 인쇄 크기와 출력 해상도는 cardPrintSettings.ts에서 관리합니다.
export const CARD_DESIGN = {
  frame: {
    outerWidth: 9, innerWidth: 2, radius: 42,
    shadow: '#94632E', champagne: '#D7AE60', highlight: '#FFF0B9',
    // 모서리 조각과 상하 중앙 보석 장식의 원본 대비 배율입니다.
    cornerScale: 1.05, jewelScale: 1,
  },
  photo: {
    x: 39, y: 166, width: 552, height: 310.5, radius: 19,
    // 1이면 전체 사진을 표시합니다. 확대 시 중심점은 왼쪽·위에서 0~1 비율입니다.
    zoom: 1, focusX: 0.5, focusY: 0.5,
  },
  // 사진 아래부터 차례대로 적용하는 섹션 간 여백과 상자 높이입니다.
  spacing: { afterPhoto: 24, statTitleToTiles: 37, statTileHeight: 85, afterStats: 20, abilityHeight: 142, afterAbility: 26 },
  type: { nameSize: 49, statIconSize: 40, statNumberSize: 37 },
  // 엠보싱 문양은 인쇄 시 글자와 겹쳐도 튀지 않도록 3~7%를 권장합니다.
  patternOpacity: 0.05,
  labels: {
    stats: '캐릭터 능력치', ability: '특별 능력', attribute: '속성',
    brand: 'MAGIC MIRROR', studio: '포도블럭스토리',
  },
} as const

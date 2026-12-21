import { publicAsset } from '../publicAsset'
// 캐릭터 합성 위치를 조정할 때 이 설정값만 수정하면 됩니다.
export const DREAM_ART = publicAsset('/assets/characters/dream-door')

// 모자와 헬멧은 눈높이, 제복과 연단은 어깨 높이를 기준으로 배치합니다.
export const DREAM_OVERLAYS = {
  policeOfficer: {
    head: { widthToFaceScale: 1.38, eyeLineAnchorY: 0.8, verticalOffsetToFaceHeight: -0.18, assetAspectRatio: 555 / 357, anchorHeightScale: 16 / 9 },
    costume: { widthToShoulderScale: 1.86, shoulderAnchorY: 0.17, verticalOffsetToShoulderWidth: -0.1, assetAspectRatio: 1002 / 842, anchorHeightScale: 16 / 9 },
    headFile: 'police-cap.webp', costumeFile: 'police-uniform.webp',
  },
  president: {
    head: null,
    costume: { widthToShoulderScale: 2.18, shoulderAnchorY: 0.22, verticalOffsetToShoulderWidth: -0.1, assetAspectRatio: 1448 / 1086, anchorHeightScale: 16 / 9 },
    headFile: null, costumeFile: 'president-suit.webp',
  },
  firefighter: {
    head: { widthToFaceScale: 1.87, eyeLineAnchorY: 0.6, verticalOffsetToFaceHeight: 0.04, assetAspectRatio: 1, anchorHeightScale: 16 / 9 },
    costume: { widthToShoulderScale: 1.9, shoulderAnchorY: 0.25, verticalOffsetToShoulderWidth: -0.06, assetAspectRatio: 1, anchorHeightScale: 16 / 9 },
    headFile: 'firefighter-helmet.webp', costumeFile: 'firefighter-uniform.webp?v=open-collar',
  },
} as const

export const PRESIDENT_PODIUM = {
  widthToShoulderScale: 1.62, shoulderAnchorY: 0, verticalOffsetToShoulderWidth: -0.14,
  assetAspectRatio: 1312 / 1199, anchorHeightScale: 16 / 9,
} as const
export const TIGER_NINJA_MASK = {
  // 투명 여백이 달라진 만큼 화면에 보이는 가면 폭을 보정합니다.
  widthToFaceScale: 1.69,
  // 새 헬멧의 눈 구멍 중심은 PNG 높이의 약 52% 지점입니다.
  eyeLineAnchorY: 0.52,
  verticalOffsetToFaceHeight: 0,
  assetAspectRatio: 1199 / 1312,
  anchorHeightScale: 16 / 9,
} as const

export const SPACE_EXPLORER_HELMET = {
  // 바이저의 투명 영역에 이마와 턱이 들어가도록 얼굴 폭과 눈높이를 기준으로 배치합니다.
  widthToFaceScale: 1.95,
  eyeLineAnchorY: 0.49,
  verticalOffsetToFaceHeight: 0,
  assetAspectRatio: 1261 / 1247,
  anchorHeightScale: 16 / 9,
} as const

export const SPACE_EXPLORER_COSTUME = {
  // 투명 여백을 정리한 우주복에서 어깨 패드의 안쪽 높이를 추적된 어깨에 맞춥니다.
  widthToShoulderScale: 1.65,
  shoulderAnchorY: 0.17,
  verticalOffsetToShoulderWidth: -0.03,
  assetAspectRatio: 1191 / 1058,
  anchorHeightScale: 16 / 9,
} as const

// 두 표정의 비율과 눈높이를 공유해 머리 크기가 전환 중에도 같게 유지됩니다.
export const FLUFFY_ALIEN_MASK = {
  closedMouthSrc: publicAsset('/assets/characters/fluffy-alien/mouth-closed.png'),
  openMouthSrc: publicAsset('/assets/characters/fluffy-alien/alien.png'),
  widthToFaceScale: 2.25,
  eyeLineAnchorY: 0.56,
  verticalOffsetToFaceHeight: 0,
  assetAspectRatio: 999 / 1115,
  anchorHeightScale: 16 / 9,
} as const

export const TIGER_NINJA_COSTUME = {
  // 호랑이 갑옷의 어깨 장식은 어깨 끝점에 맞춰 전체 PNG를 넓게 배치합니다.
  widthToShoulderScale: 1.5,
  shoulderAnchorY: 0.18,
  // 사용자 최종 피드백에 따라 갑옷 전체를 어깨 폭의 18%만큼 위로 올립니다.
  verticalOffsetToShoulderWidth: -0.18,
  assetAspectRatio: 547 / 541,
} as const

// 합본에서 잘라낸 PNG 비율과 각 머리띠 높이입니다. 기준점은 눈보다 위의 이마에 둡니다.
export const PRINCESS_OVERLAYS = {
  rabbitPrincess: { folder: 'rabbit-princess', crownRatio: 415 / 287, headbandY: 0.56, dressRatio: 511 / 434 },
  catPrincess: { folder: 'cat-princess', crownRatio: 408 / 230, headbandY: 0.56, dressRatio: 487 / 437 },
  foxPrincess: { folder: 'fox-princess', crownRatio: 393 / 254, headbandY: 0.55, dressRatio: 504 / 441 },
} as const

export const HAWK_NINJA_MASK = {
  widthToFaceScale: 2.1,
  // 투명한 눈 구멍의 중심은 정사각형 PNG 높이의 약 59% 지점입니다.
  eyeLineAnchorY: 0.59,
  // 가면을 얼굴 높이의 5%만큼 내립니다.
  verticalOffsetToFaceHeight: 0.05,
  assetAspectRatio: 1,
  // 16:9 미리보기에서 가로 폭을 세로 좌표 단위로 환산합니다.
  anchorHeightScale: 16 / 9,
} as const

export const HAWK_NINJA_COSTUME = {
  widthToShoulderScale: 1.65,
  // 날개 끝보다 안쪽에 있는 갑옷 어깨선을 실제 어깨에 맞춥니다.
  shoulderAnchorY: 0.23,
  // 갑옷을 어깨 폭의 5%만큼 위로 올립니다.
  verticalOffsetToShoulderWidth: -0.05,
  assetAspectRatio: 1,
  anchorHeightScale: 16 / 9,
} as const

export const RHINO_NINJA_MASK = {
  // 넓어진 좌우 투명 여백을 보정하면서 수정본의 세로 비율을 살립니다.
  widthToFaceScale: 2.03,
  // 수정본에서 양쪽 눈 구멍의 중심은 PNG 높이의 약 61% 지점입니다.
  eyeLineAnchorY: 0.61,
  verticalOffsetToFaceHeight: 0,
  assetAspectRatio: 1,
  anchorHeightScale: 16 / 9,
} as const

export const RHINO_NINJA_COSTUME = {
  widthToShoulderScale: 1.55,
  // 어깨 패드 안쪽의 높이를 추적된 양쪽 어깨 중앙에 맞춥니다.
  shoulderAnchorY: 0.17,
  // 갑옷을 어깨 폭의 5%만큼 위로 올립니다.
  verticalOffsetToShoulderWidth: -0.05,
  assetAspectRatio: 842 / 611,
  anchorHeightScale: 16 / 9,
} as const

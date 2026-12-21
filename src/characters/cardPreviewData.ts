import type { CardStats } from './cardStats'
import type { SpecialAbilityPair } from './specialAbilities'

// 새 캐릭터 등록 시 이 아이콘을 속성 메달과 종이 문양에 함께 사용할 수 있습니다.
export const CHARACTER_SIGILS = {
  tigerNinja: 'flame', hawkNinja: 'wind', rhinoNinja: 'mountain',
  rabbitPrincess: 'heart', catPrincess: 'crescent', foxPrincess: 'star',
} as const

export type Sigil = (typeof CHARACTER_SIGILS)[keyof typeof CHARACTER_SIGILS]
type AttributeSymbol = Sigil | 'earth' | 'dream' | 'eye' | 'atom'

export type CardPreviewData = {
  name: string
  themeEnglish: string
  attribute: string
  sigil: Sigil
  attributeMedal?: AttributeSymbol
  portraitBackground?: () => Promise<{ default: string }>
  palette: { accent: string; deep: string; mid: string; pearl: string; paperTint: string }
  stats: CardStats
  ability: { published: boolean; name: string; description: string; icon?: Sigil }
  specialAbilities?: SpecialAbilityPair
  hideAbilityTitleMarker?: boolean
  number?: string
}

const temporaryStats: CardStats = [
  { label: '힘', value: '00', icon: 'shield' },
  { label: '속도', value: '00', icon: 'stat-wind' },
  { label: '마법', value: '00', icon: 'wand' },
]

// 기존 검토 문구는 데이터에 보관합니다. 능력이 확정되면 published를 켜고 이름·설명을 입력합니다.
const draftAbility = {
  published: false, name: '', description: '캐릭터 정보가 확정되면 이곳에 소개할게요.',
}

export const CARD_PREVIEW_DATA = {
  tigerNinja: {
    name: '불꽃의 수호자',
    attribute: '불',
    themeEnglish: 'ANIMAL NINJA',
    sigil: CHARACTER_SIGILS.tigerNinja,
    attributeMedal: CHARACTER_SIGILS.tigerNinja,
    portraitBackground: () => import('./tiger-portrait-background.webp?inline'),
    palette: { accent: '#D94C43', deep: '#762D29', mid: '#A63B32', pearl: '#F8C4A1', paperTint: '#ECD2BD' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  hawkNinja: {
    name: '질풍의 전사',
    attribute: '바람',
    themeEnglish: 'ANIMAL NINJA',
    sigil: CHARACTER_SIGILS.hawkNinja,
    attributeMedal: 'wind',
    portraitBackground: () => import('./hawk-portrait-background.webp?inline'),
    palette: { accent: '#31C596', deep: '#0A4537', mid: '#197D64', pearl: '#BFF1DD', paperTint: '#D5EBDD' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  rhinoNinja: {
    name: '대지의 제왕',
    attribute: '대지',
    themeEnglish: 'ANIMAL NINJA',
    sigil: CHARACTER_SIGILS.rhinoNinja,
    attributeMedal: 'earth',
    portraitBackground: () => import('./rhino-portrait-background.webp?inline'),
    palette: { accent: '#AD68E2', deep: '#41265C', mid: '#74499B', pearl: '#EDCCFF', paperTint: '#E6D6F0' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  rabbitPrincess: {
    name: '하트 공주',
    attribute: '사랑',
    themeEnglish: 'ANIMAL PRINCESS',
    sigil: CHARACTER_SIGILS.rabbitPrincess,
    attributeMedal: 'heart',
    portraitBackground: () => import('./rabbit-princess-portrait-background.webp?inline'),
    palette: { accent: '#FF69B4', deep: '#65243F', mid: '#C94E83', pearl: '#F5CBDD', paperTint: '#F5CBDD' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  catPrincess: {
    name: '달빛 공주',
    attribute: '달빛',
    themeEnglish: 'ANIMAL PRINCESS',
    sigil: CHARACTER_SIGILS.catPrincess,
    attributeMedal: 'crescent',
    portraitBackground: () => import('./cat-princess-portrait-background.webp?inline'),
    palette: { accent: '#64B6F4', deep: '#203A72', mid: '#3F76B4', pearl: '#D4EFFF', paperTint: '#D8E8F6' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  foxPrincess: {
    name: '별빛 공주',
    attribute: '꿈',
    themeEnglish: 'ANIMAL PRINCESS',
    sigil: CHARACTER_SIGILS.foxPrincess,
    attributeMedal: 'dream',
    portraitBackground: () => import('./fox-princess-portrait-background.webp?inline'),
    palette: { accent: '#B76AEC', deep: '#4D256C', mid: '#8646A8', pearl: '#F0D7FF', paperTint: '#EDDDF5' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  spaceExplorer: {
    name: '우주 탐험가',
    attribute: '과학',
    themeEnglish: 'UNKNOWN SPACE',
    sigil: CHARACTER_SIGILS.foxPrincess,
    attributeMedal: 'atom',
    palette: { accent: '#65CEE9', deep: '#1C364E', mid: '#386783', pearl: '#D5F1FF', paperTint: '#E0EDF4' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  fluffyAlien: {
    name: '외눈박이 외계인',
    attribute: '초능력',
    themeEnglish: 'UNKNOWN SPACE',
    sigil: CHARACTER_SIGILS.foxPrincess,
    attributeMedal: 'eye',
    palette: { accent: '#80CDDE', deep: '#25455B', mid: '#467B91', pearl: '#E2F7FE', paperTint: '#E3EEF5' },
    stats: temporaryStats,
    ability: draftAbility,
  },
  policeOfficer: {
    name: '경찰관', attribute: '정의', themeEnglish: 'DREAM DOOR', sigil: 'star',
    palette: { accent: '#488DCD', deep: '#233758', mid: '#34618C', pearl: '#FFEDD1', paperTint: '#EFE5D7' },
    stats: temporaryStats, ability: draftAbility, hideAbilityTitleMarker: true,
  },
  president: {
    name: '대통령', attribute: '책임', themeEnglish: 'DREAM DOOR', sigil: 'star',
    palette: { accent: '#A65964', deep: '#34263E', mid: '#71394D', pearl: '#FFEDD1', paperTint: '#EFE5D7' },
    stats: temporaryStats, ability: draftAbility, hideAbilityTitleMarker: true,
  },
  firefighter: {
    name: '소방관', attribute: '용기', themeEnglish: 'DREAM DOOR', sigil: 'flame',
    palette: { accent: '#E77635', deep: '#712D22', mid: '#A94A2A', pearl: '#FFEDD1', paperTint: '#EFE5D7' },
    stats: temporaryStats, ability: draftAbility, hideAbilityTitleMarker: true,
  },
} satisfies Record<string, CardPreviewData>


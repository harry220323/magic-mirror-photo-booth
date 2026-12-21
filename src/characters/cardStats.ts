type StatIcon = 'sword' | 'shield' | 'stat-wind' | 'wand' | 'stat-heart' | 'book' | 'bolt' | 'brain' | 'planet'
type StatDefinition = { label: string; english: string; icon: StatIcon }
type StatRange = readonly [min: number, max: number]
type Three<T> = readonly [T, T, T]

export type CardStats = Three<{ label: string; value: string | number; icon: StatIcon }>

const MIN_CARD_STAT = 80
const MAX_CARD_STAT = 100

// 카드에 나타나는 순서대로 한글명, 영문명, SVG 아이콘을 지정합니다.
const THEME_STATS = {
  ninjaWorld: [
    { label: '공격', english: 'ATTACK', icon: 'sword' },
    { label: '방어', english: 'DEFENSE', icon: 'shield' },
    { label: '속도', english: 'SPEED', icon: 'stat-wind' },
  ],
  magicKingdom: [
    { label: '마법', english: 'MAGIC', icon: 'wand' },
    { label: '매력', english: 'CHARM', icon: 'stat-heart' },
    { label: '지혜', english: 'WISDOM', icon: 'book' },
  ],
  unknownSpace: [
    { label: '에너지', english: 'ENERGY', icon: 'bolt' },
    { label: '지능', english: 'INTELLIGENCE', icon: 'brain' },
    { label: '적응력', english: 'ADAPTABILITY', icon: 'planet' },
  ],
  dreamDoor: [
    { label: '용기', english: 'COURAGE', icon: 'shield' },
    { label: '협동', english: 'TEAMWORK', icon: 'stat-heart' },
    { label: '지혜', english: 'WISDOM', icon: 'book' },
  ],
} as const satisfies Record<string, Three<StatDefinition>>

// 캐릭터별 범위 순서는 해당 테마의 능력치 순서와 같습니다. 양 끝값을 모두 포함합니다.
const CHARACTER_STAT_RANGES = {
  tigerNinja: { theme: 'ninjaWorld', ranges: [[90, 100], [70, 85], [70, 85]] },
  hawkNinja: { theme: 'ninjaWorld', ranges: [[75, 90], [65, 80], [90, 100]] },
  rhinoNinja: { theme: 'ninjaWorld', ranges: [[80, 95], [90, 100], [60, 75]] },
  rabbitPrincess: { theme: 'magicKingdom', ranges: [[80, 95], [90, 100], [65, 80]] },
  catPrincess: { theme: 'magicKingdom', ranges: [[70, 85], [70, 85], [90, 100]] },
  foxPrincess: { theme: 'magicKingdom', ranges: [[90, 100], [75, 90], [65, 80]] },
  fluffyAlien: { theme: 'unknownSpace', ranges: [[90, 100], [80, 95], [60, 75]] },
  // 선택 목록에서 빠진 촉수 외계인의 기존 ID입니다.
  spaceFriend: { theme: 'unknownSpace', ranges: [[80, 95], [65, 80], [90, 100]] },
  spaceExplorer: { theme: 'unknownSpace', ranges: [[65, 80], [90, 100], [75, 90]] },
  policeOfficer: { theme: 'dreamDoor', ranges: [[88, 98], [84, 95], [87, 97]] },
  president: { theme: 'dreamDoor', ranges: [[80, 92], [90, 100], [88, 98]] },
  firefighter: { theme: 'dreamDoor', ranges: [[90, 100], [87, 97], [80, 92]] },
} as const satisfies Record<string, { theme: keyof typeof THEME_STATS; ranges: Three<StatRange> }>

export function getSessionCardStats(session: Map<string, CardStats>, characterId: string, fallback: CardStats): CardStats {
  const previous = session.get(characterId)
  if (previous) return previous
  if (!Object.hasOwn(CHARACTER_STAT_RANGES, characterId)) return fallback

  const { theme, ranges } = CHARACTER_STAT_RANGES[characterId as keyof typeof CHARACTER_STAT_RANGES]
  const roll = (index: 0 | 1 | 2) => {
    const [configuredMin, configuredMax] = ranges[index]
    const min = Math.min(MAX_CARD_STAT, Math.max(MIN_CARD_STAT, configuredMin))
    // 기존 상한이 공통 최저점보다 낮으면 추첨 범위를 최저점 한 값으로 고정합니다.
    const max = Math.max(min, Math.min(MAX_CARD_STAT, configuredMax))
    return { ...THEME_STATS[theme][index], value: min + Math.floor(Math.random() * (max - min + 1)) }
  }
  const stats: CardStats = [roll(0), roll(1), roll(2)]
  session.set(characterId, stats)
  return stats
}

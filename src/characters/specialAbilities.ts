import type { CARD_PREVIEW_DATA } from './cardPreviewData'

type CharacterId = keyof typeof CARD_PREVIEW_DATA
type SpecialAbility = { readonly name: string; readonly description: string }
export type SpecialAbilityPair = readonly [SpecialAbility, SpecialAbility]
type AbilityPool = readonly [SpecialAbility, SpecialAbility, ...SpecialAbility[]]

// 캐릭터별 특별 능력의 이름과 설명은 이 목록에서 함께 관리합니다.
export const SPECIAL_ABILITIES = {
  tigerNinja: [
    { name: '불꽃 손바닥', description: '추운 날에도 손을 따뜻하게 만들 수 있다.' },
    { name: '슈퍼 점프', description: '한 번의 점프로 건물보다 높이 뛰어오른다.' },
    { name: '불꽃 검', description: '손에서 불꽃으로 만들어진 검을 소환한다.' },
    { name: '불꽃 발자국', description: '걸어가는 곳마다 반짝이는 불꽃이 피어난다.' },
    { name: '호랑이 소환', description: '불꽃으로 만들어진 호랑이를 소환한다.' },
    { name: '불꽃 분신', description: '자신과 똑같은 불꽃 닌자를 만들어 낸다.' },
  ],
  hawkNinja: [
    { name: '바람의 속도', description: '바람을 타고 어디든 빠르게 달려간다.' },
    { name: '천리안', description: '아주 멀리 있는 물건도 찾아낼 수 있다.' },
    { name: '스톰 윙', description: '바람의 날개를 펼쳐 하늘을 날아다닌다.' },
    { name: '구름 산책', description: '푹신한 구름 위를 걸을 수 있다.' },
    { name: '질풍 이동', description: '눈 깜짝할 사이에 먼 곳까지 이동한다.' },
    { name: '바람의 속삭임', description: '멀리 있는 대상에게 바람으로 말을 전한다.' },
    { name: '매 소환', description: '바람의 매를 소환한다.' },
    { name: '바람의 손', description: '바람을 조종해 멀리 있는 물건을 가져온다.' },
  ],
  rhinoNinja: [
    { name: '슈퍼 파워', description: '자동차도 가볍게 들어 올릴 수 있다.' },
    { name: '무적 방패', description: '어떤 충격도 막아내는 방패를 소환한다.' },
    { name: '수정 갑옷', description: '몸을 반짝이는 크리스털 갑옷으로 감싼다.' },
    { name: '코뿔소 소환', description: '거대한 바위 코뿔소를 소환한다.' },
    { name: '보석 탐지', description: '땅속에 숨겨진 보석을 찾아낼 수 있다.' },
    { name: '거대화', description: '몸을 거인처럼 크게 만들 수 있다.' },
    { name: '대지의 손', description: '땅에서 커다란 바위 손을 만들어 낸다.' },
  ],
  rabbitPrincess: [
    { name: '디저트 매직', description: '좋아하는 디저트를 마법으로 만들어 낸다.' },
    { name: '꽃의 주문', description: '손이 닿는 곳마다 아름다운 꽃이 피어난다.' },
    { name: '하트 버블', description: '커다란 하트 비눗방울을 타고 날아다닌다.' },
    { name: '행복의 마법', description: '마법의 빛으로 모두를 웃게 만든다.' },
    { name: '인형의 생명', description: '좋아하는 인형에게 생명을 불어넣는다.' },
    { name: '캔디 레인', description: '하늘에서 알록달록한 사탕이 내리게 한다.' },
    { name: '하트 텔레파시', description: '좋아하는 친구와 마음으로 대화한다.' },
    { name: '꽃잎 드레스', description: '언제든 아름다운 꽃잎 드레스로 변신한다.' },
  ],
  catPrincess: [
    { name: '동물의 언어', description: '모든 동물과 대화할 수 있다.' },
    { name: '달빛 투명술', description: '달빛 속에서 모습을 감출 수 있다.' },
    { name: '별빛 램프', description: '작은 별을 소환해 어둠을 밝힌다.' },
    { name: '고양이 변신', description: '원하는 순간에 귀여운 고양이로 변신한다.' },
    { name: '달빛 분신', description: '자신과 똑같은 달빛 분신을 만들어 낸다.' },
    { name: '달빛 그네', description: '초승달 모양의 그네를 타고 하늘을 누빈다.' },
    { name: '별의 목소리', description: '밤하늘의 별들과 이야기를 나눌 수 있다.' },
    { name: '달의 정원', description: '달빛으로 빛나는 비밀 정원을 만들어 낸다.' },
  ],
  foxPrincess: [
    { name: '마법 붓', description: '그림으로 그린 물건이 실제로 나타난다.' },
    { name: '꿈의 여행', description: '원하는 꿈속 세계로 들어갈 수 있다.' },
    { name: '드림 포털', description: '상상 속 장소로 이어지는 문을 연다.' },
    { name: '색깔 마법', description: '손이 닿는 물건의 색을 자유롭게 바꾼다.' },
    { name: '별빛 소환', description: '손바닥 위에 반짝이는 별을 만들어 낸다.' },
    { name: '마법 옷장', description: '상상하는 모든 의상으로 변신할 수 있다.' },
    { name: '꿈의 열쇠', description: '마법의 열쇠로 비밀 세계의 문을 연다.' },
  ],
  // 외눈박이 외계인의 기존 특별 능력 목록입니다.
  fluffyAlien: [
    { name: '염력', description: '손을 대지 않고도 물건을 움직일 수 있다.' },
    { name: '순간 이동', description: '가고 싶은 곳으로 순식간에 이동한다.' },
    { name: '마인드 링크', description: '다른 생명체와 마음으로 대화한다.' },
    { name: '중력 조종', description: '주변의 물건을 공중에 띄울 수 있다.' },
    { name: '미래의 눈', description: '잠시 후에 일어날 일을 미리 볼 수 있다.' },
    { name: '복제 능력', description: '원하는 물건을 똑같이 복제한다.' },
  ],
  spaceExplorer: [
    { name: '투명 슈트', description: '원하는 순간에 모습을 감출 수 있다.' },
    { name: '시간 정지', description: '주변의 시간을 잠시 멈출 수 있다.' },
    { name: '로켓 부츠', description: '로켓 신발을 신고 우주를 날아다닌다.' },
    { name: '워프 점프', description: '먼 행성으로 순식간에 이동한다.' },
    { name: '축소 광선', description: '원하는 물건을 장난감처럼 작게 만든다.' },
  ],
  president: [
    { name: '평화의 마법', description: '싸우던 사람들을 모두 친구로 만들어 준다.' },
    { name: '슈퍼 리더십', description: '모두의 힘을 하나로 모을 수 있다.' },
    { name: '희망의 목소리', description: '한마디로 모든 사람에게 용기를 준다.' },
  ],
  firefighter: [
    { name: '슈퍼 파워', description: '무거운 장애물도 가볍게 들어 올린다.' },
    { name: '소방차 소환', description: '어디든 달려가는 마법의 소방차를 소환한다.' },
  ],
  policeOfficer: [
    { name: '정의의 레이더', description: '도움이 필요한 사람을 어디서든 찾아낸다.' },
    { name: '정의의 방패', description: '거대한 보호막으로 사람들을 지켜 준다.' },
  ],
} as const satisfies Record<CharacterId, AbilityPool>

export function getSessionSpecialAbilities(
  session: Map<CharacterId, SpecialAbilityPair>,
  characterId: CharacterId,
): SpecialAbilityPair {
  const previous = session.get(characterId)
  if (previous) return previous

  const pool = SPECIAL_ABILITIES[characterId]
  const first = Math.floor(Math.random() * pool.length)
  // 두 번째 추첨은 첫 번째 항목만 건너뛰고 나머지 항목에 같은 확률을 줍니다.
  const remainingIndex = Math.floor(Math.random() * (pool.length - 1))
  const second = remainingIndex < first ? remainingIndex : remainingIndex + 1
  const selected: SpecialAbilityPair = [pool[first], pool[second]]
  session.set(characterId, selected)
  return selected
}

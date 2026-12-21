import { publicAsset } from '../publicAsset'
import cardTemplate from './card-template.svg?raw'
import { CARD_DESIGN } from './cardDesignSettings'
import type { CardPreviewData } from './cardPreviewData'

let embeddedMapleFonts: Promise<{ bold: string; light: string }> | null = null

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

async function loadFontAsDataUrl(path: string) {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error('메이플스토리 폰트를 불러오지 못했습니다.')
  }

  const bytes = new Uint8Array(await response.arrayBuffer())
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return `data:font/ttf;base64,${btoa(binary)}`
}

function loadEmbeddedMapleFonts() {
  if (!embeddedMapleFonts) {
    embeddedMapleFonts = Promise.all([
      loadFontAsDataUrl(publicAsset('/assets/fonts/MapleStory-Bold.ttf')),
      loadFontAsDataUrl(publicAsset('/assets/fonts/MapleStory-Light.ttf')),
    ])
      .then(([bold, light]) => ({ bold, light }))
      .catch((error: unknown) => {
        embeddedMapleFonts = null
        throw error
      })
  }
  return embeddedMapleFonts
}

type Measure = CanvasRenderingContext2D

function textWidth(ctx: Measure, text: string, size: number, weight = 700) {
  ctx.font = `${weight} ${size}px MapleStory, sans-serif`
  return ctx.measureText(text).width
}

function fitSize(ctx: Measure, text: string, size: number, space: number) {
  return Math.min(size, size * space / Math.max(1, textWidth(ctx, text, size)))
}

// 공백을 우선해 줄을 바꾸되 공백 없는 긴 한글 단어도 영역 안에서 나눕니다.
function wrapLines(ctx: Measure, text: string, size: number, width: number) {
  const lines: string[] = []
  for (const paragraph of text.trim().split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.trim().split(/\s+/)) {
      const joined = line ? line + ' ' + word : word
      if (textWidth(ctx, joined, size, 300) <= width) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const letter of word) {
        if (line && textWidth(ctx, line + letter, size, 300) > width) {
          lines.push(line)
          line = ''
        }
        line += letter
      }
    }
    lines.push(line)
  }
  return lines
}

function renderStats(card: CardPreviewData, ctx: Measure) {
  const { statIconSize, statNumberSize } = CARD_DESIGN.type
  return card.stats.map((stat, i) => {
    const number = String(stat.value)
    return `<g transform="translate(${36 + 189 * i} 0)">
      <svg width="180" height="${CARD_DESIGN.spacing.statTileHeight}" viewBox="0 0 180 85" preserveAspectRatio="none"><use href="#statPlate"/></svg>
      <use href="#${stat.icon}" transform="translate(42 ${CARD_DESIGN.spacing.statTileHeight / 2}) scale(${statIconSize / 44})"/>
      <g text-anchor="middle">
        <text x="116" y="${CARD_DESIGN.spacing.statTileHeight * .345}" font-size="${fitSize(ctx, stat.label, 17, 85)}" fill="#69422d">${escapeXml(stat.label)}</text>
        <text ${typeof stat.value === 'number' ? `data-stat-value="${stat.value}"` : ''} x="116" y="${CARD_DESIGN.spacing.statTileHeight * .79}" font-size="${fitSize(ctx, number, statNumberSize, 87)}" fill="url(#ink)">${escapeXml(number)}</text>
      </g></g>`
  }).join('')
}

function renderAbility(card: CardPreviewData, ctx: Measure) {
  const { ability } = card
  const height = CARD_DESIGN.spacing.abilityHeight
  if (card.specialAbilities) {
    const columnWidth = 235
    const tiles = card.specialAbilities.map(({ name, description }, index) => {
      const x = 70 + index * 273
      const titleSize = fitSize(ctx, name, 23, columnWidth - 19)
      let fontSize = 17
      let lines = wrapLines(ctx, description, fontSize, columnWidth)
      while (lines.length * fontSize * 1.23 > height - 93 && fontSize > 1) {
        fontSize -= 0.5
        lines = wrapLines(ctx, description, fontSize, columnWidth)
      }
      return `<g data-special-ability="">
        <g data-ability-title="" style="transform-box:fill-box;transform-origin:center">
          ${card.hideAbilityTitleMarker ? '' : `<use href="#spark" transform="translate(${x - 13} 65) scale(.52)" fill="url(#cast)"/>`}
          <text x="${x}" y="73" font-size="${titleSize}" fill="${escapeXml(card.palette.deep)}">${escapeXml(name)}</text>
        </g>
        <text data-ability-description="" font-size="${fontSize}" fill="#4b3329" style="font-weight:300">${lines.map((line, lineIndex) =>
          `<tspan x="${x}" y="${100 + lineIndex * fontSize * 1.23}">${escapeXml(line)}</tspan>`).join('')}</text>
      </g>`
    }).join('')
    return `<path d="M315 54V${height - 14}" fill="none" stroke="url(#cast)" stroke-opacity=".56"/>${tiles}`
  }
  const cy = (height + 40) / 2
  const icon = 'sigil-' + escapeXml(ability.icon ?? card.sigil)
  if (!ability.published || (!ability.name && !ability.description)) {
    // 능력이 미확정이면 동일한 자리에 캐릭터 속성만 금박으로 새깁니다.
    return `<g transform="translate(315 ${cy})">
      <g fill="none" stroke="url(#metal)" stroke-width="1.2">
        <path d="M-240 0H-139Q-119 0-102-8T-65-5M240 0H139Q119 0 102-8T65-5"/>
        <path d="M-223 5H-158M223 5H158"/>
      </g>
      <g color="${escapeXml(card.palette.mid)}" opacity=".36">
        <use href="#vines" transform="translate(-36 4) scale(-.81 .72)"/>
        <use href="#vines" transform="translate(36 4) scale(.81 .72)"/>
      </g>
      <use href="#sprig" transform="translate(11 22) scale(.78)"/>
      <use href="#sprig" transform="translate(-11 22) scale(-.78 .78)"/>
      <use href="#medal" transform="scale(.94)"/>
      <use href="#${icon}" transform="scale(.84)" fill="url(#pearlInk)" stroke="#fff4d4"/>
      <g fill="url(#cast)"><use href="#spark" transform="translate(-216 0) scale(.6)"/><use href="#spark" transform="translate(216 0) scale(.6)"/></g>
    </g>`
  }
  const titleSize = fitSize(ctx, ability.name, 24, 405)
  let fontSize = 16
  let lines = wrapLines(ctx, ability.description, fontSize, 405)
  const bodyHeight = height - 58 - (ability.name ? titleSize + 5 : 0)
  while (lines.length * fontSize * 1.25 > bodyHeight && fontSize > 1) {
    fontSize -= 0.5
    lines = wrapLines(ctx, ability.description, fontSize, 405)
  }
  const titleY = cy - (lines.length * fontSize * 1.25) / 2 + titleSize / 3
  const firstLineY = ability.name ? titleY + fontSize + 5 : cy - (lines.length - 1) * fontSize * .625 + fontSize / 3
  return `<use href="#medal" transform="translate(99 ${cy}) scale(1.03)"/>
    <use href="#${icon}" transform="translate(99 ${cy}) scale(.9)" fill="url(#pearlInk)"/>
    <text x="150" y="${titleY}" font-size="${titleSize}" fill="${escapeXml(card.palette.deep)}">${escapeXml(ability.name)}</text>
    <text font-size="${fontSize}" fill="#4b3329" style="font-weight:300">${lines.map((line, i) =>
      `<tspan x="150" y="${firstLineY + i * fontSize * 1.25}">${escapeXml(line)}</tspan>`).join('')}</text>`
}

function renderAttributeMedal(card: CardPreviewData) {
  if (card.attributeMedal) {
    return `<use href="#attribute-medal-frame"/>
      <use href="#sigil-${escapeXml(card.attributeMedal)}" transform="translate(0 3) scale(.94)"
        fill="url(#attribute-symbol-gold)" stroke="#fff0b9" stroke-width="1.1" stroke-linejoin="round"/>`
  }

  const sigil = escapeXml(card.sigil)
  return `<use href="#sprig" transform="translate(9 34) scale(1.03)"/>
    <use href="#sprig" transform="translate(-9 34) scale(-1.03 1.03)"/>
    <use href="#medal" transform="scale(1.26)"/>
    <use href="#sigil-${sigil}" transform="translate(0 1.7) scale(.99)" fill="${escapeXml(card.palette.deep)}"/>
    <use href="#sigil-${sigil}" fill="url(#pearlInk)" stroke="#fff2d7" stroke-width="1.25"/>`
}

export async function createCardSvg(photoSource: string, card: CardPreviewData, visitorName: string) {
  const name = visitorName || card.name
  const [fonts, { default: nameStars }, portraitBackground] = await Promise.all([
    loadEmbeddedMapleFonts(),
    import('./card-name-stars.png?inline'),
    card.portraitBackground?.(),
    document.fonts.load('700 20px MapleStory'), document.fonts.load('300 16px MapleStory'),
  ])
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) throw new Error('카드 글자 크기를 계산하지 못했습니다.')
  const { frame, photo, spacing, labels } = CARD_DESIGN
  const statsY = photo.y + photo.height + spacing.afterPhoto
  const abilityY = statsY + spacing.statTitleToTiles + spacing.statTileHeight + spacing.afterStats
  const attrCaption = `${labels.attribute} · ${card.attribute}`
  const values: Record<string, string | number> = {
    FONT_BOLD: fonts.bold, FONT_LIGHT: fonts.light,
    DEEP: card.palette.deep, ACCENT: card.palette.accent, MID: card.palette.mid,
    PEARL: card.palette.pearl, PAPER_TINT: card.palette.paperTint,
    GOLD_SHADOW: frame.shadow, GOLD: frame.champagne, GOLD_LIGHT: frame.highlight,
    FRAME_BASE: frame.outerWidth + 2, FRAME_W: frame.outerWidth, INNER_W: frame.innerWidth,
    RADIUS: frame.radius, RAIL_RADIUS: frame.radius - 8, EDGE_RADIUS: frame.radius - 4, INNER_RADIUS: frame.radius - 14,
    CORNER_S: frame.cornerScale, GEM_S: frame.jewelScale, PATTERN_OPACITY: CARD_DESIGN.patternOpacity,
    SIGIL: 'sigil-' + card.sigil, NAME: name, CHARACTER_NAME: visitorName ? card.name : '',
    THEME: card.themeEnglish, ATTR_CAPTION: attrCaption,
    NAME_SIZE: fitSize(ctx, name, CARD_DESIGN.type.nameSize, 411),
    NAME_STARS: nameStars,
    THEME_SIZE: fitSize(ctx, card.themeEnglish, 12, Math.max(1, 218 - 0.9 * card.themeEnglish.length)),
    ATTR_SIZE: fitSize(ctx, attrCaption, 12.5, 86),
    PHOTO: photoSource, PHOTO_X: photo.x, PHOTO_Y: photo.y, PHOTO_W: photo.width, PHOTO_H: photo.height,
    PHOTO_R: photo.radius, PHOTO_OUT_R: photo.radius + 6,
    PHOTO_OUT_W: photo.width + 12, PHOTO_OUT_H: photo.height + 12,
    PHOTO_RAIL_W: photo.width + 6.4, PHOTO_RAIL_H: photo.height + 6.4,
    IMAGE_X: photo.width * (1 - photo.zoom) * photo.focusX, IMAGE_Y: photo.height * (1 - photo.zoom) * photo.focusY,
    IMAGE_W: photo.width * photo.zoom, IMAGE_H: photo.height * photo.zoom,
    STATS_Y: statsY, TILES_Y: spacing.statTitleToTiles, STATS_HEADING: labels.stats,
    ABILITY_Y: abilityY, ABILITY_H: spacing.abilityHeight, ABILITY_INNER_H: spacing.abilityHeight - 6,
    ABILITY_HEADING: labels.ability, FOOTER_Y: abilityY + spacing.abilityHeight + spacing.afterAbility,
    BRAND: labels.brand, STUDIO: labels.studio, NUMBER: card.number ?? '',
  }
  // 직접 생성한 SVG 조각 안의 사용자 텍스트도 위에서 XML 이스케이프합니다.
  const artwork: Record<string, string> = {
    ATTRIBUTE_MEDAL: renderAttributeMedal(card),
    PORTRAIT_BACKGROUND: portraitBackground
      ? `<image width="${photo.width}" height="${photo.height}" preserveAspectRatio="xMidYMid slice" href="${escapeXml(portraitBackground.default)}"/>`
      : `<rect width="${photo.width}" height="${photo.height}" fill="url(#portraitBackdrop)"/>
        <rect width="${photo.width}" height="${photo.height}" fill="url(#portraitPearl)" opacity=".24"/>`,
    STAT_TILES: renderStats(card, ctx),
    ABILITY_BODY: renderAbility(card, ctx),
  }
  return cardTemplate.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key: string) => {
    if (Object.hasOwn(artwork, key)) return artwork[key]
    if (!Object.hasOwn(values, key)) throw new Error(`카드 설정값을 찾을 수 없습니다: ${key}`)
    return escapeXml(String(values[key]))
  })
}

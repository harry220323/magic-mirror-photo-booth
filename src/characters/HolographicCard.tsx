import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import cardBack from './card-back.webp'

const clampAxis = (value: number) => Math.max(-1, Math.min(1, value))

function createTitleBurst(title: SVGGElement) {
  const svg = 'http://www.w3.org/2000/svg'
  const doc = title.ownerDocument
  const layer = doc.createElementNS(svg, 'g')
  const bounds = title.getBBox()
  layer.setAttribute('transform', `translate(${bounds.x + bounds.width / 2} ${bounds.y + bounds.height / 2})`)
  layer.setAttribute('aria-hidden', 'true')
  title.before(layer)
  const stars = Array.from({ length: 10 }, (_, i) => {
    const star = doc.createElementNS(svg, 'use')
    const angle = (i + 0.3) * Math.PI / 5
    star.setAttribute('href', '#spark')
    star.setAttribute('fill', i % 2 ? '#fff2ba' : '#ffd660')
    star.setAttribute('stroke', '#ad722b')
    star.setAttribute('stroke-width', '0.8')
    layer.append(star)
    return { star, x: Math.cos(angle) * (bounds.width / 2 + 22), y: Math.sin(angle) * 29, size: i % 2 ? 0.6 : 0.95 }
  })
  return {
    draw(age: number) {
      const t = Math.max(0, Math.min(1, age / 440))
      layer.style.opacity = String(t === 0 ? 0 : Math.min(1, (1 - t) * 2))
      if (t === 0 || t === 1) return
      const radius = 0.5 + 0.5 * (1 - (1 - t) ** 3)
      for (const { star, x, y, size } of stars) {
        star.setAttribute('transform', `translate(${x * radius} ${y * radius}) rotate(${t * 32}) scale(${size * (1 - t * 0.5)})`)
      }
    },
    remove: () => layer.remove(),
  }
}

const summonSparks = Array.from({ length: 18 }, (_, index) => {
  const angle = index * Math.PI * 2 / 18
  const distance = 42 + (index % 3) * 8
  const x = Math.cos(angle) * distance
  const y = Math.sin(angle) * distance
  return {
    '--spark-from-x': `${x * 0.67}%`,
    '--spark-from-y': `${y * 0.67}%`,
    '--spark-to-x': `${x}%`,
    '--spark-to-y': `${y}%`,
    '--spark-size': `${7 + (index % 4) * 3}px`,
  } as CSSProperties
})

export function HolographicCard({ src, name, isSummoning, canTilt }: {
  src: string
  name: string
  isSummoning: boolean
  canTilt: boolean
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [artwork, setArtwork] = useState<Document | null>(null)

  useLayoutEffect(() => {
    if (!artwork) return
    const stats = Array.from(artwork.querySelectorAll('[data-stat-value]'), node => ({
      node, target: Number(node.getAttribute('data-stat-value')),
    }))
    const abilities = Array.from(artwork.querySelectorAll('[data-special-ability]'), group => ({
      title: group.querySelector<SVGGElement>('[data-ability-title]')!,
      description: group.querySelector<SVGTextElement>('[data-ability-description]')!,
    }))
    // 화면 속 SVG만 갱신하며 저장·인쇄용 원본에는 최종 값이 들어 있습니다.
    const countMs = 800
    const fadeMs = 280
    const popMs = 360
    const abilityStepMs = popMs + fadeMs + 550
    const end = countMs + abilities.length * abilityStepMs
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const bursts = canTilt && !motion.matches ? abilities.map(({ title }) => createTitleBurst(title)) : []
    let frame = 0
    function paint(elapsed: number) {
      const progress = Math.min(elapsed / countMs, 1)
      for (const { node, target } of stats) {
        node.textContent = String(Math.floor(target * progress))
      }
      abilities.forEach(({ title, description }, index) => {
        const age = elapsed - countMs - index * abilityStepMs
        bursts[index]?.draw(age)
        const p = Math.max(0, Math.min(1, age / popMs))
        // 짧게 확대된 제목이 한 번 반동을 주고 원래 크기에 안착합니다.
        let scale = 1
        if (p < 0.3) scale = 0.55 + 0.8 * Math.sin(p / 0.3 * Math.PI / 2)
        else if (p < 1) scale += 0.35 * (1 - p) / 0.7 * Math.cos((p - 0.3) / 0.7 * Math.PI * 1.5)
        title.style.transform = `scale(${scale})`
        title.style.opacity = age < 0 ? '0' : '1'
        description.style.opacity = String(Math.max(0, Math.min(1, (age - popMs) / fadeMs)))
      })
    }
    paint(0)
    if (!canTilt) return
    const start = performance.now()
    function tick(now: number) {
      const elapsed = motion.matches ? end : now - start
      paint(elapsed)
      if (elapsed < end) frame = requestAnimationFrame(tick)
    }
    tick(start)
    return () => {
      cancelAnimationFrame(frame)
      bursts.forEach(burst => burst.remove())
    }
  }, [artwork, canTilt])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || !canTilt) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let previousTime = 0
    let revealStart: number | null = performance.now()
    let x = 0, y = 0, targetX = 0, targetY = 0

    function draw(time: number) {
      frame = 0
      if (!stage || motion.matches) return
      if (revealStart !== null) {
        // 처음 한 번 카드를 좌우로 살짝 돌려 손대기 전에도 반사광을 볼 수 있게 합니다.
        const progress = Math.min(1, (time - revealStart) / 1900)
        const wave = Math.sin(progress * Math.PI * 2) * Math.sin(progress * Math.PI)
        targetX = -wave * 0.94
        targetY = wave * 0.42
        if (progress === 1) revealStart = null
      }
      // 참고 코드의 60fps lerp(0.085)를 화면 주사율에 맞게 환산합니다.
      const elapsed = previousTime ? time - previousTime : 1000 / 60
      const ease = 1 - Math.pow(1 - 0.085, elapsed / (1000 / 60))
      previousTime = time
      x += (targetX - x) * ease
      y += (targetY - y) * ease
      const moving = Math.abs(x - targetX) + Math.abs(y - targetY) > 0.002
      if (!moving) {
        x = targetX
        y = targetY
      }

      // 최대 기울기와 대각선 반사 위치는 원본 셰이더의 tilt / sweep 계수를 사용합니다.
      const style = stage.style
      style.setProperty('--tilt-x', `${-y * 0.19}rad`)
      style.setProperty('--tilt-y', `${x * 0.24}rad`)
      style.setProperty('--spot-x', `${50 + x * 48}%`)
      style.setProperty('--spot-y', `${50 + y * 48}%`)
      style.setProperty('--sweep', `${50 + (x * 0.90 + y * 0.22) * 48}%`)
      style.setProperty('--foil-x', `${50 + x * 38 - y * 15}%`)
      if (moving || revealStart !== null) schedule()
      else previousTime = 0
    }

    function schedule() {
      if (!frame && !motion.matches) frame = requestAnimationFrame(draw)
    }
    function aim(nextX: number, nextY: number) {
      revealStart = null
      targetX = clampAxis(nextX)
      targetY = clampAxis(nextY)
      schedule()
    }
    function point(event: PointerEvent) {
      if (!event.isPrimary || !stage || motion.matches) return
      // 회전하지 않는 바깥 요소가 기준이어야 카드 모서리에서도 떨리지 않습니다.
      const bounds = stage.getBoundingClientRect()
      aim(
        2 * (event.clientX - bounds.left) / bounds.width - 1,
        2 * (event.clientY - bounds.top) / bounds.height - 1,
      )
    }
    function press(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return
      if (event.pointerType !== 'mouse') stage?.setPointerCapture(event.pointerId)
      point(event)
    }
    function center() { aim(0, 0) }
    function leave(event: PointerEvent) {
      if (event.isPrimary && !stage?.hasPointerCapture(event.pointerId)) center()
    }
    function release(event: PointerEvent) {
      if (event.isPrimary && event.pointerType !== 'mouse') center()
    }
    function keydown(event: KeyboardEvent) {
      if (motion.matches) return
      switch (event.key) {
        case 'ArrowLeft': aim(targetX - 0.4, targetY); break
        case 'ArrowRight': aim(targetX + 0.4, targetY); break
        case 'ArrowUp': aim(targetX, targetY - 0.4); break
        case 'ArrowDown': aim(targetX, targetY + 0.4); break
        case 'Escape': center(); break
        default: return
      }
      event.preventDefault()
    }
    function resetMotion() {
      cancelAnimationFrame(frame)
      frame = previousTime = x = y = 0
      center()
    }

    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    stage.addEventListener('pointerdown', press, options)
    stage.addEventListener('pointermove', point, options)
    stage.addEventListener('pointerleave', leave, options)
    stage.addEventListener('pointerup', release, options)
    stage.addEventListener('lostpointercapture', release, options)
    stage.addEventListener('pointercancel', center, options)
    stage.addEventListener('keydown', keydown, options)
    stage.addEventListener('blur', center, options)
    motion.addEventListener('change', resetMotion, options)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      listeners.abort()
    }
  }, [src, canTilt])

  return (
    <div className="holo-card" ref={stageRef} role="group" tabIndex={canTilt ? 0 : -1} aria-hidden={!canTilt}
      aria-label="홀로그램 카드. 드래그하거나 방향키로 기울여 보세요.">
      {isSummoning && (
        <div className="summon-effects" aria-hidden="true">
          <span className="summon-orbit" />
          <span className="summon-orbit summon-orbit-purple" />
          {summonSparks.map((style, index) => <span className="summon-spark" key={index} style={style} />)}
        </div>
      )}
      <div className="holo-card-turn">
        <div className="holo-card-face">
          <object className="live-card-artwork" data={src} type="image/svg+xml" tabIndex={-1}
            aria-label={`${name} 캐릭터 카드`}
            onLoad={event => setArtwork(event.currentTarget.contentDocument)} />
          <img className="character-card-artwork print-card-artwork" src={src} alt={`${name} 캐릭터 카드`} draggable={false} />
          <div className="holo-card-finish" aria-hidden="true">
            <div className="holo-card-foil" />
            <div className="holo-card-light" />
          </div>
        </div>
        <img className="holo-card-back" src={cardBack} alt="" aria-hidden="true" draggable={false} />
      </div>
    </div>
  )
}

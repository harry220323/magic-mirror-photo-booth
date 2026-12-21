import { publicAsset } from './publicAsset'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useCamera } from './camera/useCamera'
import { captureCompositePhoto, composePhoto, type CapturedPhoto } from './camera/captureCompositePhoto'
import { CARD_PREVIEW_DATA } from './characters/cardPreviewData'
import { getSessionCardStats, type CardStats } from './characters/cardStats'
import { getSessionSpecialAbilities, type SpecialAbilityPair } from './characters/specialAbilities'
import { HolographicCard } from './characters/HolographicCard'
import cardGalleryBackground from './characters/card-entrance-background.png'
import { HeldProp, NINJA_PROPS } from './characters/HeldProp'
import { createCardSvg } from './characters/cardTemplate'
import { removePhotoBackground } from './characters/removePhotoBackground'
import { renderCardPng } from './characters/renderCardPng'
import {
  DREAM_ART,
  DREAM_OVERLAYS,
  PRESIDENT_PODIUM,
  FLUFFY_ALIEN_MASK,
  HAWK_NINJA_COSTUME,
  HAWK_NINJA_MASK,
  PRINCESS_OVERLAYS,
  RHINO_NINJA_COSTUME,
  RHINO_NINJA_MASK,
  SPACE_EXPLORER_COSTUME,
  SPACE_EXPLORER_HELMET,
  TIGER_NINJA_COSTUME,
  TIGER_NINJA_MASK,
} from './characters/overlaySettings'
import { useFaceLandmarker, type FaceMetrics } from './tracking/useFaceLandmarker'
import { usePoseLandmarker, type UpperBodyMetrics } from './tracking/usePoseLandmarker'

type CostumeOverlaySettings = {
  widthToShoulderScale: number
  shoulderAnchorY: number
  verticalOffsetToShoulderWidth: number
  assetAspectRatio: number
  anchorHeightScale?: number
}

type MaskOverlaySettings = {
  widthToFaceScale: number
  eyeLineAnchorY: number
  verticalOffsetToFaceHeight: number
  assetAspectRatio: number
  anchorHeightScale?: number
}

type CharacterId = keyof typeof CARD_PREVIEW_DATA
type DreamCharacterId = keyof typeof DREAM_OVERLAYS

function isDreamCharacter(id: CharacterId): id is DreamCharacterId {
  return Object.hasOwn(DREAM_OVERLAYS, id)
}
type Theme = {
  id: string
  label: string
  characterIds: CharacterId[]
  mirrorLeft: number
  mirrorWidth: number
}
type ExperienceScreen = 'start' | 'introFlash' | 'theme' | 'themeOpening' | 'character' | 'transform' | 'card'
const SUMMON_DURATION_MS = 1600
const CARD_REVEAL_MS = 760
const CARD_ENTRANCE_VIDEO = publicAsset('/assets/cards/card-entrance.mp4?v=2')
const MIRROR_HALL_ART = publicAsset('/assets/themes/mirror-hall-scenes.webp?v=dream-door')
const CHARACTER_SELECTION_ART = publicAsset('/assets/characters/selection-background.png')
const SPACE_EXPLORER_ART = publicAsset('/assets/characters/space-explorer/helmet.png')
const MIRROR_HALL_VIDEO = publicAsset('/assets/themes/mirror-hall-scenes.mp4?v=dream-door')
const PORTAL_GLOW_MS = 500
const PORTAL_FLASH_IN_MS = 100

function MirrorHallBackdrop() {
  const [videoFailed, setVideoFailed] = useState(false)
  if (videoFailed) {
    return <img className="mirror-hall-art" src={MIRROR_HALL_ART} alt="" draggable={false} />
  }
  return (
    <video className="mirror-hall-art" src={MIRROR_HALL_VIDEO} poster={MIRROR_HALL_ART}
      autoPlay muted loop playsInline preload="auto" disablePictureInPicture aria-hidden="true"
      onError={() => setVideoFailed(true)} />
  )
}

function cardFileName(takenAt: Date, characterName: string) {
  const pad = (value: number) => String(value).padStart(2, '0')
  const date = [takenAt.getFullYear(), pad(takenAt.getMonth() + 1), pad(takenAt.getDate())].join('-')
  const time = [takenAt.getHours(), takenAt.getMinutes(), takenAt.getSeconds()].map(pad).join('-')
  return `${date}_${time}_${characterName}.png`
}

type NinjaId = keyof typeof NINJA_PROPS
type PrincessId = keyof typeof PRINCESS_OVERLAYS

function crownSource(character: PrincessId) {
  return publicAsset(`/assets/characters/${PRINCESS_OVERLAYS[character].folder}/crown-sheet.png?v=royal-dresses`)
}

function isNinja(character: CharacterId): character is NinjaId {
  return Object.hasOwn(NINJA_PROPS, character)
}

const characterOptions: { id: CharacterId; propImage: string }[] = [
  { id: 'tigerNinja', propImage: NINJA_PROPS.tigerNinja.src },
  { id: 'hawkNinja', propImage: NINJA_PROPS.hawkNinja.src },
  { id: 'rhinoNinja', propImage: NINJA_PROPS.rhinoNinja.src },
  { id: 'rabbitPrincess', propImage: crownSource('rabbitPrincess') },
  { id: 'catPrincess', propImage: crownSource('catPrincess') },
  { id: 'foxPrincess', propImage: crownSource('foxPrincess') },
  { id: 'spaceExplorer', propImage: SPACE_EXPLORER_ART },
  { id: 'policeOfficer', propImage: DREAM_ART + '/police-cap.webp' },
  { id: 'president', propImage: DREAM_ART + '/president-podium.webp' },
  { id: 'firefighter', propImage: DREAM_ART + '/firefighter-helmet.webp' },
  { id: 'fluffyAlien', propImage: FLUFFY_ALIEN_MASK.closedMouthSrc },
]

// 원본 그림 너비에 대한 백분율입니다. 터치 영역과 빛이 같은 거울을 가리키게 합니다.
const themeOptions: Theme[] = [
  {
    id: 'magicKingdom', label: '마법 왕국', characterIds: ['rabbitPrincess', 'catPrincess', 'foxPrincess'], mirrorLeft: 6.2, mirrorWidth: 20.8,
  },
  {
    id: 'ninjaWorld', label: '닌자 세계', characterIds: ['tigerNinja', 'hawkNinja', 'rhinoNinja'], mirrorLeft: 29.3, mirrorWidth: 19.4,
  },
  {
    id: 'unknownSpace', label: '미지의 우주', characterIds: ['spaceExplorer', 'fluffyAlien'], mirrorLeft: 51.4, mirrorWidth: 19.2,
  },
  {
    id: 'dreamDoor', label: '꿈의 문', characterIds: ['policeOfficer', 'president', 'firefighter'], mirrorLeft: 73, mirrorWidth: 20.6,
  },
]

function getMaskOverlayStyle(face: FaceMetrics | null, settings: MaskOverlaySettings) {
  if (!face) return undefined

  const width = face.width * settings.widthToFaceScale
  const height = (width / settings.assetAspectRatio) * (settings.anchorHeightScale ?? 1)
  const top = face.eyeCenterY - height * settings.eyeLineAnchorY + face.height * settings.verticalOffsetToFaceHeight
  return {
    left: `${(face.eyeCenterX - width / 2) * 100}%`,
    top: `${top * 100}%`,
    width: `${width * 100}%`,
    transform: `rotate(${face.rotation}deg)`,
    transformOrigin: `50% ${settings.eyeLineAnchorY * 100}%`,
  }
}

function getCostumeOverlayStyle(
  pose: UpperBodyMetrics | null,
  settings: CostumeOverlaySettings,
) {
  if (!pose) {
    return undefined
  }

  const shoulderCenterX = (pose.leftShoulder.x + pose.rightShoulder.x) / 2
  const shoulderCenterY = (pose.leftShoulder.y + pose.rightShoulder.y) / 2
  const costumeWidth = pose.shoulderWidth * settings.widthToShoulderScale
  const costumeHeight = (costumeWidth / settings.assetAspectRatio) * (settings.anchorHeightScale ?? 1)
  // 어깨 중앙을 이미지의 어깨선에 고정해 얼굴과 몸통이 독립적으로 움직이게 합니다.
  const verticalOffset = pose.shoulderWidth * (16 / 9) * settings.verticalOffsetToShoulderWidth

  return {
    left: `${(shoulderCenterX - costumeWidth / 2) * 100}%`,
    top: `${(shoulderCenterY - costumeHeight * settings.shoulderAnchorY + verticalOffset) * 100}%`,
    width: `${costumeWidth * 100}%`,
    transform: `rotate(${pose.rotation}deg)`,
    transformOrigin: `50% ${settings.shoulderAnchorY * 100}%`,
  }
}

function App() {
  const [flowScreen, setFlowScreen] = useState<ExperienceScreen>('start')
  const [selectedTheme, setSelectedTheme] = useState<Theme | null>(null)
  const [selectedCharacterId, setSelectedCharacterId] = useState<CharacterId>('rabbitPrincess')
  const [countdownValue, setCountdownValue] = useState<number | null>(null)
  const [capturedPhoto, setCapturedPhoto] = useState<(CapturedPhoto & { stats: CardStats; specialAbilities: SpecialAbilityPair }) | null>(null)
  const sessionStats = useRef(new Map<string, CardStats>())
  const sessionAbilities = useRef(new Map<CharacterId, SpecialAbilityPair>())
  const [isPhotoProcessing, setIsPhotoProcessing] = useState(false)
  const [captureError, setCaptureError] = useState<string | null>(null)
  const [cardDownload, setCardDownload] = useState<{ url: string; fileName: string } | null>(null)
  const [summonState, setSummonState] = useState<'ready' | 'spinning' | 'complete'>('ready')
  const [cardEntrance, setCardEntrance] = useState<'playing' | 'back' | 'revealing' | 'front'>('playing')
  const [cardEntranceFailed, setCardEntranceFailed] = useState(false)
  const entrancePlaying = cardEntrance === 'playing'
  const cardEntranceVideoRef = useRef<HTMLVideoElement>(null)
  const [cardSvgUrl, setCardSvgUrl] = useState<string | null>(null)
  const [cardActionMessage, setCardActionMessage] = useState<string | null>(null)
  const [isIntroPlaying, setIsIntroPlaying] = useState(false)
  const [isThemeFlashReveal, setIsThemeFlashReveal] = useState(false)
  const [introPlaybackError, setIntroPlaybackError] = useState(false)
  const [isNameEntryOpen, setIsNameEntryOpen] = useState(false)
  const [visitorName, setVisitorName] = useState('')
  const headOverlayRef = useRef<HTMLImageElement>(null)
  const costumeOverlayRef = useRef<HTMLImageElement>(null)
  const propCanvasRef = useRef<HTMLCanvasElement>(null)
  const podiumRef = useRef<HTMLImageElement>(null)
  const capturePhotoRef = useRef<() => void>(() => undefined)
  const introVideoRef = useRef<HTMLVideoElement>(null)
  const {
    videoRef: mirrorCameraRef, status: mirrorCameraStatus,
    startCamera: startMirrorCamera, stopCamera: stopMirrorCamera,
  } = useCamera()
  const { videoRef, status, message, startCamera, stopCamera } = useCamera()
  const faceTracking = useFaceLandmarker(videoRef, status === 'ready')
  const poseTracking = usePoseLandmarker(videoRef, status === 'ready')

  const showMirrorCamera = flowScreen === 'start' && !isIntroPlaying
  useEffect(() => {
    if (!showMirrorCamera) return
    void startMirrorCamera()
    return stopMirrorCamera
  }, [showMirrorCamera, startMirrorCamera, stopMirrorCamera])

  useEffect(() => {
    if (flowScreen === 'transform') {
      void startCamera()
    }
  }, [flowScreen, startCamera])

  useEffect(() => {
    if (flowScreen !== 'transform' && (status === 'ready' || status === 'requesting')) {
      stopCamera()
    }
  }, [flowScreen, status, stopCamera])

  const ninja = isNinja(selectedCharacterId) ? selectedCharacterId : null

  const stageCharacters = {
    tigerNinja: {
      head: {
        src: publicAsset('/assets/characters/tiger-ninja/mask.png?v=85e98a06'),
        style: getMaskOverlayStyle(faceTracking.face, TIGER_NINJA_MASK),
      },
      costume: {
        src: publicAsset('/assets/characters/tiger-ninja/costume.png'),
        style: getCostumeOverlayStyle(poseTracking.pose, TIGER_NINJA_COSTUME),
      },
    },
    hawkNinja: {
      head: {
        src: publicAsset('/assets/characters/hawk-ninja/mask.png'),
        style: getMaskOverlayStyle(faceTracking.face, HAWK_NINJA_MASK),
      },
      costume: {
        src: publicAsset('/assets/characters/hawk-ninja/costume.png?v=updated-armor'),
        style: getCostumeOverlayStyle(poseTracking.pose, HAWK_NINJA_COSTUME),
      },
    },
    rhinoNinja: {
      head: {
        src: publicAsset('/assets/characters/rhino-ninja/mask.png?v=67369fe9'),
        style: getMaskOverlayStyle(faceTracking.face, RHINO_NINJA_MASK),
      },
      costume: {
        src: publicAsset('/assets/characters/rhino-ninja/costume.png'),
        style: getCostumeOverlayStyle(poseTracking.pose, RHINO_NINJA_COSTUME),
      },
    },
  }

  function princessOverlays(character: PrincessId) {
    const settings = PRINCESS_OVERLAYS[character]
    return {
      head: {
        src: crownSource(character),
        style: getMaskOverlayStyle(faceTracking.face, {
          widthToFaceScale: 1.9, eyeLineAnchorY: settings.headbandY,
          verticalOffsetToFaceHeight: -0.42, assetAspectRatio: settings.crownRatio,
          anchorHeightScale: 16 / 9,
        }),
      },
      costume: {
        src: publicAsset(`/assets/characters/${settings.folder}/dress-sheet.png?v=royal-dresses`),
        style: getCostumeOverlayStyle(poseTracking.pose, {
          widthToShoulderScale: 2.4, shoulderAnchorY: 0.09,
          verticalOffsetToShoulderWidth: -0.15, assetAspectRatio: settings.dressRatio,
          anchorHeightScale: 16 / 9,
        }),
      },
    }
  }
  const isFluffyAlien = selectedCharacterId === 'fluffyAlien'
  const isSpaceExplorer = selectedCharacterId === 'spaceExplorer'
  function dreamOverlays(id: DreamCharacterId) {
    const dream = DREAM_OVERLAYS[id]
    return {
      head: dream.head && { src: DREAM_ART + '/' + dream.headFile, style: getMaskOverlayStyle(faceTracking.face, dream.head) },
      costume: { src: DREAM_ART + '/' + dream.costumeFile, style: getCostumeOverlayStyle(poseTracking.pose, dream.costume) },
    }
  }
  const podiumStyle = selectedCharacterId === 'president'
    ? getCostumeOverlayStyle(poseTracking.pose, PRESIDENT_PODIUM) : undefined
  const activeCharacter = isDreamCharacter(selectedCharacterId) ? dreamOverlays(selectedCharacterId) : isFluffyAlien
    ? { head: {
      src: faceTracking.face?.mouthOpen ? FLUFFY_ALIEN_MASK.openMouthSrc : FLUFFY_ALIEN_MASK.closedMouthSrc,
      style: getMaskOverlayStyle(faceTracking.face, FLUFFY_ALIEN_MASK),
    }, costume: null }
    : isSpaceExplorer
      ? {
        head: { src: SPACE_EXPLORER_ART, style: getMaskOverlayStyle(faceTracking.face, SPACE_EXPLORER_HELMET) },
        costume: {
          src: publicAsset('/assets/characters/space-explorer/costume.png?v=ex07'),
          style: getCostumeOverlayStyle(poseTracking.pose, SPACE_EXPLORER_COSTUME),
        },
      }
      : isNinja(selectedCharacterId) ? stageCharacters[selectedCharacterId] : princessOverlays(selectedCharacterId)
  const cardPreviewData = CARD_PREVIEW_DATA[selectedCharacterId]
  const visitorCardName = visitorName.trim()
  const cardTitle = visitorCardName || cardPreviewData.name
  const availableCharacterOptions = characterOptions.filter((character) => selectedTheme?.characterIds.includes(character.id))
  const captureReady = status === 'ready' && Boolean(faceTracking.face && (poseTracking.pose || isFluffyAlien))

  capturePhotoRef.current = () => {
    const video = videoRef.current
    // 촬영 후 입이 움직여도 셔터 순간의 이미지가 카드에 들어가도록 소스를 고정합니다.
    let headImage = headOverlayRef.current
    if (isFluffyAlien && headImage && activeCharacter.head) {
      headImage = new Image()
      headImage.src = activeCharacter.head.src
    }
    const costumeImage = costumeOverlayRef.current

    if (!video || !captureReady || (activeCharacter.costume && !costumeImage)
      || (activeCharacter.head && !headImage) || (podiumStyle && !podiumRef.current)) {
      setCaptureError(isFluffyAlien ? '얼굴을 화면 안에 맞춘 뒤 다시 촬영해 주세요.'
        : '얼굴과 상체를 화면 안에 맞춘 뒤 다시 촬영해 주세요.')
      return
    }

    setIsPhotoProcessing(true)
    setCaptureError(null)
    void captureCompositePhoto({
      video,
      headImage,
      headLayout: activeCharacter.head?.style,
      costumeImage,
      costumeLayout: activeCharacter.costume?.style,
      foregroundImage: podiumRef.current,
      foregroundLayout: podiumStyle,
      propCanvas: propCanvasRef.current,
    })
      .then((photo) => {
        const stats = getSessionCardStats(sessionStats.current, selectedCharacterId, cardPreviewData.stats)
        const specialAbilities = getSessionSpecialAbilities(sessionAbilities.current, selectedCharacterId)
        setCardEntrance('playing')
        setCardEntranceFailed(false)
        setCapturedPhoto({ ...photo, stats, specialAbilities })
        setFlowScreen('card')
      })
      .catch(() => {
        setCaptureError('사진을 만들지 못했어요. 카메라와 캐릭터 추적을 확인해 주세요.')
      })
      .finally(() => setIsPhotoProcessing(false))
  }

  useEffect(() => {
    if (countdownValue === null) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      if (countdownValue > 1) {
        setCountdownValue(countdownValue - 1)
        return
      }

      setCountdownValue(null)
      capturePhotoRef.current()
    }, 1000)

    return () => window.clearTimeout(timeoutId)
  }, [countdownValue])

  useEffect(() => {
    setCardDownload(null)
    setSummonState('ready')
    setCardSvgUrl(null)
    setCardActionMessage(null)
    // 영상 재생 중에는 배경 제거와 카드 합성이 메인 스레드를 점유하지 않도록 한다.
    if (!capturedPhoto || entrancePlaying) {
      return
    }

    let cancelled = false
    let previewUrl: string | null = null
    let downloadUrl: string | null = null

    const personLayer = isFluffyAlien
      ? Promise.resolve(capturedPhoto.cameraFrame)
      : removePhotoBackground(capturedPhoto.cameraFrame)
    void personLayer
      .then((person) => {
        if (cancelled) return null
        const portrait = composePhoto(person, capturedPhoto.characters)
        return createCardSvg(portrait, {
          ...CARD_PREVIEW_DATA[selectedCharacterId],
          stats: capturedPhoto.stats,
          specialAbilities: capturedPhoto.specialAbilities,
        }, visitorCardName)
      })
      .then((cardSvg) => {
        if (cancelled || !cardSvg) {
          return null
        }
        previewUrl = URL.createObjectURL(new Blob([cardSvg], { type: 'image/svg+xml;charset=utf-8' }))
        setCardSvgUrl(previewUrl)
        return renderCardPng(cardSvg)
      })
      .then((png) => {
        if (png && !cancelled) {
          downloadUrl = URL.createObjectURL(png)
          setCardDownload({
            url: downloadUrl,
            fileName: cardFileName(capturedPhoto.takenAt, CARD_PREVIEW_DATA[selectedCharacterId].name),
          })
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCardActionMessage('카드를 만들지 못했어요. 다시 촬영해 주세요.')
        }
      })

    return () => {
      cancelled = true
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
      if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    }
  }, [capturedPhoto, selectedCharacterId, visitorCardName, isFluffyAlien, entrancePlaying])

  useEffect(() => {
    if (summonState !== 'spinning') return
    const timer = window.setTimeout(() => setSummonState('complete'), SUMMON_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [summonState])

  useEffect(() => {
    if (flowScreen !== 'card' || cardEntrance !== 'playing') return
    let cancelled = false
    void cardEntranceVideoRef.current?.play().catch(() => {
      if (cancelled) return
      setCardEntranceFailed(true)
      setCardEntrance('back')
    })
    return () => { cancelled = true }
  }, [flowScreen, cardEntrance])

  useEffect(() => {
    if (cardEntrance !== 'revealing') return
    const timer = window.setTimeout(() => setCardEntrance('front'), CARD_REVEAL_MS)
    return () => window.clearTimeout(timer)
  }, [cardEntrance])

  function handleStartCapture() {
    if (!captureReady || countdownValue !== null || isPhotoProcessing) {
      return
    }

    setCaptureError(null)
    setCountdownValue(3)
  }

  function handleRetake() {
    setCapturedPhoto(null)
    setCaptureError(null)
    setFlowScreen('transform')
  }

  function handleSelectTheme(theme: Theme) {
    if (flowScreen !== 'theme') return
    setSelectedTheme(theme)
    setFlowScreen('themeOpening')
  }

  function handleSelectCharacter(characterId: CharacterId) {
    setSelectedCharacterId(characterId)
    setFlowScreen('transform')
  }

  useEffect(() => {
    if (flowScreen !== 'themeOpening') return
    const timer = window.setTimeout(() => setFlowScreen('character'), PORTAL_GLOW_MS + PORTAL_FLASH_IN_MS)
    return () => window.clearTimeout(timer)
  }, [flowScreen])

  function handleEndExperience() {
    sessionStats.current.clear()
    sessionAbilities.current.clear()
    stopCamera()
    introVideoRef.current?.pause()
    if (introVideoRef.current) {
      introVideoRef.current.currentTime = 0
      introVideoRef.current.playbackRate = 1
    }
    setFlowScreen('start')
    setIsIntroPlaying(false)
    setIsThemeFlashReveal(false)
    setIntroPlaybackError(false)
    setSelectedTheme(null)
    setSelectedCharacterId('rabbitPrincess')
    setIsNameEntryOpen(false)
    setVisitorName('')
    setCountdownValue(null)
    setCapturedPhoto(null)
    setIsPhotoProcessing(false)
    setCaptureError(null)
  }

  async function handleStartIntro() {
    const video = introVideoRef.current
    if (!video || isIntroPlaying || !visitorName.trim()) {
      return
    }

    setIntroPlaybackError(false)
    video.currentTime = 0
    video.playbackRate = 1
    try {
      await video.play()
      setIsIntroPlaying(true)
    } catch {
      setIntroPlaybackError(true)
    }
  }

  function handleIntroEnded() {
    setIsIntroPlaying(false)
    setIntroPlaybackError(false)
    setSelectedTheme(null)
    setFlowScreen('introFlash')
    window.setTimeout(() => {
      setIsThemeFlashReveal(true)
      setFlowScreen('theme')
      window.setTimeout(() => setIsThemeFlashReveal(false), 420)
    }, 110)
  }

  if (flowScreen === 'start') {
    return (
      <main className={`mirror-intro-screen${isIntroPlaying ? ' is-playing' : ''}`}>
        {isIntroPlaying && <link rel="preload" as="image" href={MIRROR_HALL_ART} />}
        <img className="mirror-intro-image" src={publicAsset("/assets/intro/magic-mirror.png")} alt="" />
        {showMirrorCamera && (
          <div className="mirror-reflection-scene" aria-hidden="true">
            <div className="mirror-reflection-glass">
              <video
                ref={mirrorCameraRef}
                className={mirrorCameraStatus === 'ready' ? 'is-ready' : undefined}
                autoPlay
                muted
                playsInline
              />
            </div>
          </div>
        )}
        <img
          className="mirror-intro-image mirror-intro-frame"
          src={publicAsset("/assets/intro/magic-mirror - 복사본.png")}
          alt=""
          draggable={false}
        />
        <video
          ref={introVideoRef}
          className="mirror-intro-video"
          src={publicAsset("/assets/intro/portal-intro.mp4")}
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          onEnded={handleIntroEnded}
          onError={() => {
            setIsIntroPlaying(false)
            if (introVideoRef.current) {
              introVideoRef.current.playbackRate = 1
            }
            setIntroPlaybackError(true)
          }}
        />
        {!isIntroPlaying && !isNameEntryOpen && (
          <div className="mirror-intro-entry">
            <button className="mirror-intro-prompt" type="button" onClick={() => setIsNameEntryOpen(true)}>
              마법 거울 깨우기
            </button>
          </div>
        )}
        {!isIntroPlaying && isNameEntryOpen && (
          <form className="mirror-intro-form" onSubmit={(event) => {
            event.preventDefault()
            void handleStartIntro()
          }}>
            <label htmlFor="visitor-name">이름을 입력해 주세요</label>
            <input
              id="visitor-name"
              type="text"
              autoComplete="off"
              autoFocus
              enterKeyHint="go"
              maxLength={24}
              required
              value={visitorName}
              onChange={(event) => setVisitorName(event.target.value)}
            />
            <button className="mirror-intro-prompt" type="submit" disabled={!visitorName.trim()}>
              {introPlaybackError ? '다시 눌러 주세요' : '마법 세계 입장'}
            </button>
          </form>
        )}
      </main>
    )
  }

  if (flowScreen === 'introFlash') {
    return <main className="intro-flash-screen" aria-hidden="true" />
  }

  if (flowScreen === 'theme' || flowScreen === 'themeOpening') {
    const opening = flowScreen === 'themeOpening'
    return (
      <main className={`mirror-hall${isThemeFlashReveal && !opening ? ' theme-flash-reveal' : ''}`}
        style={{ '--portal-glow-time': `${PORTAL_GLOW_MS}ms`, '--portal-flash-time': `${PORTAL_FLASH_IN_MS}ms` } as CSSProperties}
        aria-labelledby="theme-heading">
        <link rel="preload" as="image" href={CHARACTER_SELECTION_ART} />
        <div className="mirror-hall-scene">
          <MirrorHallBackdrop />
          {opening && selectedTheme && (
            <div className="mirror-door-glow" aria-hidden="true"
              style={{ '--door-center': `${selectedTheme.mirrorLeft + selectedTheme.mirrorWidth / 2}%` } as CSSProperties} />
          )}
          <h1 id="theme-heading">테마 선택</h1>
          {themeOptions.map((theme) => (
            <button
              key={theme.id}
              className="mirror-portal"
              data-theme={theme.id}
              style={{ left: `${theme.mirrorLeft}%`, width: `${theme.mirrorWidth}%` }}
              disabled={opening}
              type="button"
              onClick={() => handleSelectTheme(theme)}
            >
              <span>{theme.label}</span>
            </button>
          ))}
          <button className="mirror-hall-back" type="button" disabled={opening} onClick={handleEndExperience}>처음으로</button>
        </div>
        {opening && <div className="mirror-door-flash" aria-hidden="true" />}
      </main>
    )
  }

  if (flowScreen === 'character' && selectedTheme) {
    const isNinjaWorld = selectedTheme.id === 'ninjaWorld'
    const selectionPrompt = selectedTheme.id === 'dreamDoor' ? '오늘의 꿈을 골라요.'
      : selectedTheme.id === 'unknownSpace' ? '변신할 우주 캐릭터를 골라요.'
      : isNinjaWorld ? '무기를 골라 닌자로 변신해요.' : '왕관을 골라 공주로 변신해요.'
    return (
      <main className="character-arrival" aria-labelledby="character-heading">
        {selectedTheme.id === 'unknownSpace' && <link rel="preload" as="image" href={FLUFFY_ALIEN_MASK.openMouthSrc} />}
        <img className="character-backdrop" src={CHARACTER_SELECTION_ART} alt="" draggable={false} />
        <section className="character-stage">
          <header>
            <h1 id="character-heading">{selectedTheme.label}</h1>
            <p className="welcome-copy">{availableCharacterOptions.length ? selectionPrompt : '이 세계의 캐릭터를 준비하고 있어요.'}</p>
          </header>
          {availableCharacterOptions.length > 0 && (
            <div className="character-selector has-props" role="group" aria-label="캐릭터 선택">
              {availableCharacterOptions.map((character) => (
                <button
                  key={character.id}
                  className="character-choice"
                  type="button"
                  onClick={() => handleSelectCharacter(character.id)}
                >
                  <span className="character-choice-prop">
                    <img src={character.propImage} alt="" draggable={false} />
                  </span>
                  <span>{CARD_PREVIEW_DATA[character.id].name}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flow-actions">
            <button className="camera-button secondary" type="button" onClick={() => setFlowScreen('theme')}>
              테마 다시 선택
            </button>
          </div>
        </section>
      </main>
    )
  }

  if (flowScreen === 'card') {
    const faceDown = cardEntrance === 'playing' || cardEntrance === 'back'
    const revealing = cardEntrance === 'revealing'
    return (
      <main className={`card-gallery${faceDown ? ' is-card-face-down' : ''}${revealing ? ' is-card-revealing' : ''}${summonState === 'spinning' ? ' is-summoning' : ''}`}
        style={{ '--summon-time': `${SUMMON_DURATION_MS}ms`, '--card-reveal-time': `${CARD_REVEAL_MS}ms` } as CSSProperties}
        aria-label="홀로그램 카드 감상">
        <img className="card-gallery-backdrop" src={cardGalleryBackground} alt="" draggable={false} />
        {!entrancePlaying && cardSvgUrl && (
          <HolographicCard src={cardSvgUrl} name={cardTitle} isSummoning={summonState === 'spinning'} canTilt={cardEntrance === 'front'} />
        )}
        {!cardEntranceFailed && cardEntrance !== 'front' && (
          <video ref={cardEntranceVideoRef} className="card-entrance-video" src={CARD_ENTRANCE_VIDEO}
            poster={cardGalleryBackground} preload="auto" autoPlay muted playsInline disablePictureInPicture aria-hidden="true"
            onEnded={() => setCardEntrance('back')}
            onError={() => {
              setCardEntranceFailed(true)
              setCardEntrance('back')
            }} />
        )}
        {cardEntrance === 'back' && cardSvgUrl && (
          <button type="button" className="card-reveal-trigger" onClick={() => setCardEntrance(
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'front' : 'revealing',
          )}>
            카드 터치
          </button>
        )}
        {cardEntrance === 'front' && cardSvgUrl && (
          <div className="gallery-actions">
            <p className="gallery-feedback" role="status">
              {cardActionMessage ?? (summonState === 'complete' ? '마법 카드가 나타났어요!' : '')}
            </p>
            {summonState === 'complete' && (
              <button className="camera-button gallery-home" type="button" onClick={handleEndExperience}>처음으로</button>
            )}
            {cardDownload ? (
              <a className="camera-button gallery-claim" href={cardDownload.url} download={cardDownload.fileName}
                aria-disabled={summonState === 'spinning'}
                onClick={(event) => {
                  if (summonState === 'spinning' || event.detail > 1) {
                    event.preventDefault()
                    return
                  }
                  setSummonState('spinning')
                }}>
                {summonState === 'ready' && '현실로 소환!'}
                {summonState === 'spinning' && '소환 중…'}
                {summonState === 'complete' && '다시 받기'}
              </a>
            ) : cardActionMessage ? (
              <button className="camera-button gallery-claim" type="button" onClick={handleRetake}>다시 촬영</button>
            ) : (
              <button className="camera-button gallery-claim" type="button" disabled>카드 준비 중…</button>
            )}
          </div>
        )}
        {cardEntrance !== 'playing' && !cardSvgUrl && (
          <div className="gallery-status" role="status">
            <p>{cardActionMessage ?? '나만의 카드를 만들고 있어요…'}</p>
            {cardActionMessage && <button className="camera-button" type="button" onClick={handleRetake}>다시 촬영</button>}
          </div>
        )}
      </main>
    )
  }

  return (
    <main className="camera-screen-transform" aria-label="캐릭터 사진 촬영">
      {isFluffyAlien && <link rel="preload" as="image" href={FLUFFY_ALIEN_MASK.closedMouthSrc} />}
      <div className="capture-viewport">
        <div
          className={`camera-preview${status === 'ready' ? ' is-ready' : ''}`}
        >
          <video
            ref={videoRef}
            className="camera-video"
            autoPlay
            muted
            playsInline
            aria-label="거울 모드 카메라 미리보기"
          />
          {status !== 'ready' && (
            <div className="camera-placeholder" aria-hidden="true">
              <span className="camera-placeholder-icon">◎</span>
            </div>
          )}
          {faceTracking.face && activeCharacter.head && (
            <img
              ref={headOverlayRef}
              className="character-overlay"
              src={activeCharacter.head.src}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={activeCharacter.head.style}
            />
          )}
          {activeCharacter.costume?.style && (
            <img
              ref={costumeOverlayRef}
              className="costume-overlay"
              src={activeCharacter.costume.src}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={activeCharacter.costume.style}
            />
          )}
          {podiumStyle && (
            <img ref={podiumRef} className="character-overlay" src={DREAM_ART + '/president-podium.webp'}
              alt="" aria-hidden="true" draggable={false} style={podiumStyle} />
          )}
          {ninja && (
            <HeldProp art={NINJA_PROPS[ninja]} hand={poseTracking.hand}
              shoulderWidth={poseTracking.pose?.shoulderWidth ?? 0} canvasRef={propCanvasRef} videoRef={videoRef} />
          )}
          {countdownValue !== null && (
            <div className="photo-countdown" role="timer" aria-live="assertive">
              <span>{countdownValue}</span>
            </div>
          )}
        </div>
      </div>
      <div className="capture-controls">
        <button
          className="camera-button"
          type="button"
          onClick={handleStartCapture}
          disabled={!captureReady || countdownValue !== null || isPhotoProcessing}
        >
          {countdownValue !== null ? '촬영 중…' : isPhotoProcessing ? '사진 만드는 중…' : '사진 촬영'}
        </button>
        {(captureError || status === 'error' || isPhotoProcessing
          || ((isFluffyAlien || isSpaceExplorer) && status === 'ready' && !captureReady)) && (
          <p className={`camera-message${status === 'error' || captureError ? ' has-error' : ''}`} role="status" aria-live="polite">
            {captureError ?? (status === 'error' ? message
              : isPhotoProcessing ? '사진 만드는 중…'
                : isSpaceExplorer ? '얼굴과 상체가 화면에 들어오도록 서 주세요.' : '얼굴이 카메라에 보이도록 서 주세요.')}
          </p>
        )}
      </div>
    </main>
  )
}

export default App

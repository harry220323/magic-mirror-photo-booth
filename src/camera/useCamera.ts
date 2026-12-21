import { useCallback, useEffect, useRef, useState } from 'react'

type CameraStatus = 'idle' | 'requesting' | 'ready' | 'error'

function getCameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return '카메라 권한이 필요해요. 브라우저 주소창에서 카메라 접근을 허용해 주세요.'
    }

    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      return '연결된 카메라를 찾지 못했어요. 카메라 연결을 확인해 주세요.'
    }

    if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
      return '카메라를 사용할 수 없어요. 다른 앱에서 사용 중인지 확인해 주세요.'
    }

    if (error.name === 'OverconstrainedError') {
      return '카메라가 요청한 화면 크기를 지원하지 않아요. 카메라 설정을 확인해 주세요.'
    }
  }

  return '카메라를 시작하지 못했어요. 연결과 브라우저 권한을 확인해 주세요.'
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mountedRef = useRef(false)
  const startRequestRef = useRef(false)
  const requestIdRef = useRef(0)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [message, setMessage] = useState('카메라를 켜면 화면에 실시간으로 보여요.')

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
      stopStream(streamRef.current)
      streamRef.current = null
    }
  }, [])

  const startCamera = useCallback(async () => {
    if (startRequestRef.current || streamRef.current) {
      return
    }

    if (!window.isSecureContext) {
      setStatus('error')
      setMessage('카메라를 사용하려면 HTTPS 주소로 접속해 주세요.')
      return
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error')
      setMessage('이 브라우저에서는 카메라를 사용할 수 없어요. 안전한 연결에서 다시 열어 주세요.')
      return
    }

    startRequestRef.current = true
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    setStatus('requesting')
    setMessage('카메라 연결을 기다리고 있어요.')

    let stream: MediaStream | null = null

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      })

      if (!mountedRef.current || !videoRef.current || requestIdRef.current !== requestId) {
        stopStream(stream)
        return
      }

      streamRef.current = stream
      videoRef.current.srcObject = stream
      await videoRef.current.play()

      if (mountedRef.current && requestIdRef.current === requestId) {
        setStatus('ready')
        setMessage('카메라가 연결됐어요. 화면을 보며 위치를 맞춰 주세요.')
      }
    } catch (error) {
      stopStream(stream)
      if (requestIdRef.current !== requestId) {
        return
      }

      if (streamRef.current === stream) {
        streamRef.current = null
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }

      if (mountedRef.current) {
        setStatus('error')
        setMessage(getCameraErrorMessage(error))
      }
    } finally {
      if (requestIdRef.current === requestId) {
        startRequestRef.current = false
      }
    }
  }, [])

  const stopCamera = useCallback(() => {
    requestIdRef.current += 1
    startRequestRef.current = false
    stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setStatus('idle')
    setMessage('카메라가 꺼졌어요.')
  }, [])

  return { videoRef, status, message, startCamera, stopCamera }
}

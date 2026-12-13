import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, LoaderCircle, X } from 'lucide-react'
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'
import { classifyHand, gestureLabel, getPalmCenter, getPointAxis } from './gestureMath'

interface GestureControllerProps {
  active: boolean
  onClose: () => void
  onRotate: (deltaX: number, deltaY: number) => void
  onZoom: (delta: number) => void
  onConfirm: () => void
  onPoint: (point: { x: number; y: number } | null) => void
}

type CameraStatus = 'idle' | 'loading' | 'ready' | 'error'

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
]

const CONFIRM_COOLDOWN = 1200
const ZOOM_STEP = 0.06

export default function GestureController({
  active,
  onClose,
  onRotate,
  onZoom,
  onConfirm,
  onPoint,
}: GestureControllerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const callbacksRef = useRef({ onRotate, onZoom, onConfirm, onPoint })
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [gesture, setGesture] = useState('none')
  const [handCount, setHandCount] = useState(0)

  useEffect(() => {
    callbacksRef.current = { onRotate, onZoom, onConfirm, onPoint }
  }, [onRotate, onZoom, onConfirm, onPoint])

  useEffect(() => {
    if (!active) {
      setStatus('idle')
      setGesture('none')
      setHandCount(0)
      return
    }

    const videoElement = videoRef.current
    const canvasElement = canvasRef.current
    let cancelled = false
    let stream: MediaStream | null = null
    let landmarker: HandLandmarker | null = null
    let frameId = 0
    let lastVideoTime = -1
    let lastDetectionAt = 0

    let candidateKey = 'none'
    let candidateFrames = 0
    let stableKey = 'none'
    let lastConfirmAt = 0
    let confirmLatched = false
    let smoothAxisX = 0
    let smoothAxisY = 0
    let smoothPoint: { x: number; y: number } | null = null

    const setCurrentGesture = (next: string) => {
      setGesture((current) => (current === next ? current : next))
    }

    const drawHands = (hands: NormalizedLandmark[][]) => {
      const canvas = canvasElement
      const context = canvas?.getContext('2d')
      if (!canvas || !context) return
      context.clearRect(0, 0, canvas.width, canvas.height)

      // 旋转中立区提示：指尖回到中心附近即停止转动
      context.save()
      context.setLineDash([3, 5])
      context.strokeStyle = 'rgba(120, 180, 220, 0.22)'
      context.lineWidth = 1
      context.beginPath()
      context.arc(canvas.width / 2, canvas.height / 2, canvas.width * 0.08, 0, Math.PI * 2)
      context.stroke()
      context.setLineDash([])
      context.beginPath()
      context.moveTo(canvas.width / 2 - 5, canvas.height / 2)
      context.lineTo(canvas.width / 2 + 5, canvas.height / 2)
      context.moveTo(canvas.width / 2, canvas.height / 2 - 5)
      context.lineTo(canvas.width / 2, canvas.height / 2 + 5)
      context.stroke()
      context.restore()

      context.strokeStyle = 'rgba(103, 184, 255, 0.65)'
      context.fillStyle = 'rgba(211, 235, 255, 0.9)'
      context.lineWidth = 1
      hands.forEach((hand) => {
        HAND_CONNECTIONS.forEach(([from, to]) => {
          context.beginPath()
          context.moveTo(hand[from].x * canvas.width, hand[from].y * canvas.height)
          context.lineTo(hand[to].x * canvas.width, hand[to].y * canvas.height)
          context.stroke()
        })
        hand.forEach((point, index) => {
          context.beginPath()
          context.arc(
            point.x * canvas.width,
            point.y * canvas.height,
            index % 4 === 0 ? 2.2 : 1.4,
            0,
            Math.PI * 2,
          )
          context.fill()
        })
      })
    }

    const clearPoint = () => {
      if (smoothPoint !== null) {
        smoothPoint = null
        callbacksRef.current.onPoint(null)
      }
    }

    const processHands = (hands: NormalizedLandmark[][], now: number) => {
      setHandCount(hands.length)
      drawHands(hands)

      const poses = hands.map(classifyHand)
      let key = 'none'

      if (hands.length >= 2 && poses.every((pose) => pose.kind === 'open')) {
        key = 'confirm'
      } else {
        const primary = poses.findIndex((pose) => pose.kind !== 'none')
        if (primary >= 0) {
          const pose = poses[primary]
          if (pose.kind === 'open') key = 'zoom-in'
          else if (pose.kind === 'pinch') key = 'zoom-out'
          else if (pose.kind === 'point') key = 'rotate'
        }
      }

      // 稳定阈值：连续 2 帧一致才切换，避免抖动
      if (key === candidateKey) candidateFrames += 1
      else {
        candidateKey = key
        candidateFrames = 1
      }
      if (candidateFrames >= 2) stableKey = candidateKey
      if (hands.length === 0) {
        stableKey = 'none'
        candidateKey = 'none'
        candidateFrames = 0
        confirmLatched = false
      }

      setCurrentGesture(stableKey)

      // 光标：掌心位置，始终跟随
      if (hands.length > 0) {
        const palm = getPalmCenter(hands[0])
        const next = { x: 1 - palm.x, y: palm.y }
        smoothPoint = smoothPoint
          ? {
              x: smoothPoint.x * 0.7 + next.x * 0.3,
              y: smoothPoint.y * 0.7 + next.y * 0.3,
            }
          : next
        callbacksRef.current.onPoint(smoothPoint)
      } else {
        clearPoint()
      }

      if (stableKey === 'zoom-in') {
        callbacksRef.current.onZoom(-ZOOM_STEP)
        return
      }
      if (stableKey === 'zoom-out') {
        callbacksRef.current.onZoom(ZOOM_STEP)
        return
      }
      if (stableKey === 'rotate') {
        const pointHand = hands[poses.findIndex((pose) => pose.kind === 'point')] ?? hands[0]
        if (pointHand) {
          const axis = getPointAxis(pointHand)
          const DEAD_ZONE = 0.08
          const FULL_RANGE = 0.24
          const shape = (value: number) => {
            const offset = Math.abs(value - 0.5)
            if (offset <= DEAD_ZONE) return 0
            return Math.min(1, (offset - DEAD_ZONE) / FULL_RANGE) * Math.sign(value - 0.5)
          }
          const targetX = shape(axis.x)
          const targetY = shape(axis.y)
          smoothAxisX = smoothAxisX * 0.6 + targetX * 0.4
          smoothAxisY = smoothAxisY * 0.6 + targetY * 0.4
          if (Math.abs(smoothAxisX) > 0.02 || Math.abs(smoothAxisY) > 0.02) {
            callbacksRef.current.onRotate(smoothAxisX * 0.015, smoothAxisY * 0.009)
          }
        }
        return
      }
      if (stableKey === 'confirm') {
        if (!confirmLatched && now - lastConfirmAt > CONFIRM_COOLDOWN) {
          lastConfirmAt = now
          confirmLatched = true
          callbacksRef.current.onConfirm()
        }
        return
      }
      confirmLatched = false
    }

    const detect = (now: number) => {
      if (cancelled) return
      frameId = requestAnimationFrame(detect)
      const video = videoElement
      if (
        !video
        || !landmarker
        || video.readyState < 2
        || video.currentTime === lastVideoTime
        || now - lastDetectionAt < 33
      ) return

      lastVideoTime = video.currentTime
      lastDetectionAt = now
      try {
        const result = landmarker.detectForVideo(video, now)
        processHands(result.landmarks, now)
      } catch {
        if (!cancelled) {
          setStatus('error')
          setErrorMessage('手势识别暂时中断，请关闭摄像头后重试。')
        }
      }
    }

    const start = async () => {
      setStatus('loading')
      setErrorMessage('')
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('当前浏览器不支持摄像头，请使用最新版 Chrome 或 Edge。')
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        const video = videoElement
        if (!video) return
        video.srcObject = stream
        await video.play()

        const { FilesetResolver, HandLandmarker: Landmarker } = await import('@mediapipe/tasks-vision')
        // wasm 走 CDN，避免部署包里出现 14MB 的超限文件
        const fileset = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm',
        )
        landmarker = await Landmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: '/models/hand-landmarker.task', delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
        })
        if (cancelled) {
          landmarker.close()
          return
        }
        setStatus('ready')
        frameId = requestAnimationFrame(detect)
      } catch (error) {
        if (cancelled) return
        setStatus('error')
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          setErrorMessage('摄像头权限未开启。请在浏览器地址栏允许访问后重试。')
        } else if (error instanceof DOMException && error.name === 'NotFoundError') {
          setErrorMessage('未检测到摄像头，仍可使用鼠标完成全部操作。')
        } else {
          setErrorMessage(error instanceof Error ? error.message : '手势模型加载失败，请检查网络后重试。')
        }
      }
    }

    void start()

    return () => {
      cancelled = true
      cancelAnimationFrame(frameId)
      callbacksRef.current.onPoint(null)
      landmarker?.close()
      stream?.getTracks().forEach((track) => track.stop())
      if (videoElement) videoElement.srcObject = null
      canvasElement?.getContext('2d')?.clearRect(0, 0, canvasElement.width, canvasElement.height)
    }
  }, [active])

  if (!active) return null

  return (
    <section className="camera-preview" aria-label="手势识别摄像头">
      <div className="camera-preview-header">
        <span><i className={status === 'ready' ? 'is-online' : ''} /> GESTURE INPUT</span>
        <button type="button" onClick={onClose} aria-label="关闭摄像头">
          <X size={13} />
        </button>
      </div>
      <div className="camera-media">
        <video ref={videoRef} muted playsInline aria-label="实时摄像头画面" />
        <canvas ref={canvasRef} width={320} height={200} />
        {status === 'loading' && (
          <div className="camera-message">
            <LoaderCircle className="spin" size={21} />
            <span>正在启用手势识别</span>
            <small>首次加载需要片刻</small>
          </div>
        )}
        {status === 'error' && (
          <div className="camera-message camera-error">
            <CameraOff size={23} strokeWidth={1.4} />
            <span>摄像头不可用</span>
            <small>{errorMessage}</small>
          </div>
        )}
        <span className="camera-corner top-left" />
        <span className="camera-corner top-right" />
        <span className="camera-corner bottom-left" />
        <span className="camera-corner bottom-right" />
      </div>
      <div className="camera-preview-footer">
        <div>
          <Camera size={13} strokeWidth={1.5} />
          <strong>{gestureLabel(gesture)}</strong>
        </div>
        <span>{handCount} {handCount === 1 ? 'HAND' : 'HANDS'}</span>
      </div>
    </section>
  )
}

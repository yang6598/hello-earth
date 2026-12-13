import { useCallback, useEffect, useRef, useState } from 'react'
import { startBgMusic } from '../lib/bgMusic'

const SKIP_HOLD_MS = 900

interface IntroProps {
  onEnter: () => void
}

/** 视频即背景：CG 原速播完后转为循环背景，地球持续转动，手写标题出现在画面左侧 */
export default function Intro({ onEnter }: IntroProps) {
  const [landed, setLanded] = useState(false)
  const [holding, setHolding] = useState(false)
  const [muted, setMuted] = useState(false)
  const holdTimerRef = useRef<number | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const landedRef = useRef(false)

  // 优先带原声自动播放；浏览器拦截时降级为静音，首次点击/按键立即恢复声音
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = false
    video.volume = 1
    video.play().catch(() => {
      video.muted = true
      setMuted(true)
      video.play().catch(() => {})
    })
  }, [])

  useEffect(() => {
    if (!muted) return
    const enableSound = () => {
      const video = videoRef.current
      if (!video) return
      video.muted = false
      setMuted(false)
    }
    window.addEventListener('pointerdown', enableSound, { once: true })
    window.addEventListener('keydown', enableSound, { once: true })
    return () => {
      window.removeEventListener('pointerdown', enableSound)
      window.removeEventListener('keydown', enableSound)
    }
  }, [muted])

  /** 落地：标题浮现，视频转为循环背景继续播放（不减速、不静止），声音换成背景音乐 */
  const land = useCallback((restart: boolean) => {
    setHolding(false)
    setLanded(true)
    const video = videoRef.current
    if (!video) return
    landedRef.current = true
    video.loop = true
    video.playbackRate = 1
    video.muted = true
    startBgMusic()
    if (restart) video.currentTime = 0
    video.play().catch(() => {})
  }, [])

  const handleEnded = useCallback(() => {
    // 第一遍原速播完：无缝接回开头继续当背景
    land(true)
  }, [land])

  useEffect(() => {
    const cancelHold = () => {
      setHolding(false)
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current)
        holdTimerRef.current = null
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      event.preventDefault()
      if (holdTimerRef.current !== null) return
      setHolding(true)
      holdTimerRef.current = window.setTimeout(() => {
        if (!landedRef.current) land(false)
      }, SKIP_HOLD_MS)
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') cancelHold()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', cancelHold)
    return () => {
      cancelHold()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', cancelHold)
    }
  }, [land])

  return (
    <div className={`intro-overlay ${landed ? 'is-landing' : ''}`}>
      <video
        ref={videoRef}
        className="intro-video"
        src="/intro.mp4"
        autoPlay
        playsInline
        preload="auto"
        onEnded={handleEnded}
      />
      {landed && <div className="intro-landing-shade" aria-hidden="true" />}
      {!landed && (
        <div className={`intro-skip ${holding ? 'is-holding' : ''}`}>
          <span className="intro-skip-track"><i /></span>
          <span>长按空格跳过</span>
          {muted && <span className="intro-sound-hint">点击画面开启原声</span>}
        </div>
      )}
      {landed && (
        <div className="intro-landing-content">
          <h1 className="intro-title">
            你好<span className="intro-bang">！</span>地球
          </h1>
          <div className="intro-credit" aria-hidden="true">
            <i />
            <span>HELLO EARTH · 2026</span>
          </div>
          <button type="button" className="intro-enter" onClick={onEnter}>
            <span>进入</span>
            <i aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

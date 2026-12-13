import { useEffect, useRef, useState } from 'react'
import { applyAiVoice } from '../lib/aiVoice'

interface TransitionProps {
  onDone: () => void
}

/** 欢迎页 → 主界面的转场：播放 CG 时地球说「正在前往中」，画面右下角显示加载百分比，结束后眨眼两下再露出主界面 */
export default function Transition({ onDone }: TransitionProps) {
  const [blink, setBlink] = useState(false)
  const [percent, setPercent] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const utterance = new SpeechSynthesisUtterance('主人，正在前往中。')
    applyAiVoice(utterance)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.play().catch(() => {
      video.muted = true
      video.play().catch(() => {})
    })
  }, [])

  // 百分比跟随播放进度平滑累积，只增不减
  useEffect(() => {
    if (blink) return
    const video = videoRef.current
    if (!video) return
    let frame = 0
    const tick = () => {
      const { currentTime, duration } = video
      if (Number.isFinite(duration) && duration > 0) {
        const value = Math.min(100, Math.round((currentTime / duration) * 100))
        setPercent((prev) => (value > prev ? value : prev))
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [blink])

  useEffect(() => {
    if (!blink) return
    const timer = window.setTimeout(onDone, 1350)
    return () => window.clearTimeout(timer)
  }, [blink, onDone])

  return (
    <div className={`transition-overlay ${blink ? 'is-blink' : ''}`}>
      {!blink && (
        <>
          <video
            ref={videoRef}
            className="transition-video"
            src="/transition.mp4"
            autoPlay
            playsInline
            onEnded={() => {
              setPercent(100)
              setBlink(true)
            }}
            onError={() => {
              setPercent(100)
              setBlink(true)
            }}
          />
          <div className="transition-hud">
            <span className="transition-percent">
              {percent}
              <i>%</i>
            </span>
            <span className="transition-label">LOADING WORLD</span>
          </div>
          <div className="transition-rail" aria-hidden="true">
            <i style={{ width: `${percent}%` }} />
          </div>
        </>
      )}
    </div>
  )
}

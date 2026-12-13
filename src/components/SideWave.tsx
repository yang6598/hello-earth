import { useEffect, useRef } from 'react'
import { getSpectrum } from '../lib/audioLevel'

const BARS = 22
const UNIT = 8
const DOT = 5

/** 沉浸模式最右侧的点阵振幅：贴右边缘横向生长，长度由音乐频段实时驱动 */
export default function SideWave({ active, color }: { active: boolean; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const colorRef = useRef(color)
  colorRef.current = color

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const levels = new Float32Array(BARS)
    let frame = 0
    let width = 0
    let height = 0

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    const draw = () => {
      frame = window.requestAnimationFrame(draw)
      const spectrum = getSpectrum()
      context.clearRect(0, 0, width, height)

      const slot = height / BARS
      const maxDots = Math.max(6, Math.floor((width - 16) / UNIT))
      const center = (BARS - 1) / 2

      for (let i = 0; i < BARS; i += 1) {
        // 垂直方向中间对应低频、两端对应高频，形成纺锤形轮廓
        const order = Math.abs(i - center) / center
        const binIndex = spectrum
          ? Math.min(spectrum.length - 1, 1 + Math.floor((1 - order) * (spectrum.length - 2) * 0.72))
          : 0
        // 补偿 0.22 音量但不过度饱和；两端基础长度压到很低，让轮廓明显
        const raw = spectrum ? Math.min(1, (spectrum[binIndex] / 255) * 5) : 0
        const energy = raw * (0.16 + (1 - order) * 0.84)
        levels[i] += (energy - levels[i]) * 0.4

        const dots = Math.max(2, Math.round(levels[i] * maxDots))
        const y = i * slot + slot / 2 - DOT / 2

        context.fillStyle = colorRef.current
        for (let k = 0; k < dots; k += 1) {
          context.globalAlpha = Math.max(0.14, 1 - k / maxDots) * 0.92
          context.fillRect(width - (k + 1) * UNIT, y, DOT, DOT)
        }
      }

      context.globalAlpha = 1
    }

    resize()
    window.addEventListener('resize', resize)
    frame = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [active])

  if (!active) return null
  return <canvas ref={canvasRef} className="side-wave" aria-hidden="true" />
}

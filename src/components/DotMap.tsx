import { useEffect, useRef } from 'react'

interface DotMapProps {
  /** 当前新闻序号，每次翻页都会让点阵重新聚合成型 */
  index: number
}

interface Dot {
  mx: number
  my: number
  size: number
}

const TONE = '126, 190, 240'
const ASSEMBLE = 900

/**
 * 点阵世界地图：采样地球日间贴图的大陆位置生成细点。
 * 每次翻页，点会先散开再从不同方向聚回大陆轮廓，形成“粒子重组”的感觉。
 */
export default function DotMap({ index }: DotMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dotsRef = useRef<Dot[]>([])
  const layoutRef = useRef({ width: 0, height: 0, originX: 0, originY: 0, mapWidth: 0, dpr: 1 })
  const frameRef = useRef(0)
  const shiftRef = useRef(0)
  const offsetRef = useRef(0)

  // 用贴图采样出大陆点阵，只算一次
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true

    const image = new Image()
    image.src = '/textures/earth-day-4k.jpg'
    image.onload = () => {
      if (!active) return
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      layoutRef.current = { width, height, originX: 0, originY: 0, mapWidth: 0, dpr }

      const off = document.createElement('canvas')
      off.width = 720
      off.height = 360
      const octx = off.getContext('2d')
      if (!octx) return
      octx.drawImage(image, 0, 0, off.width, off.height)
      const data = octx.getImageData(0, 0, off.width, off.height).data

      const mapWidth = width * 1.04
      const mapHeight = mapWidth / 2
      const originX = (width - mapWidth) / 2
      const originY = (height - mapHeight) / 2
      layoutRef.current = { width, height, originX, originY, mapWidth, dpr }

      const step = 3.6
      const dots: Dot[] = []
      for (let y = 0; y < mapHeight; y += step) {
        for (let x = 0; x < mapWidth; x += step) {
          const u = Math.min(off.width - 1, Math.round((x / mapWidth) * (off.width - 1)))
          const v = Math.min(off.height - 1, Math.round((y / mapHeight) * (off.height - 1)))
          const i = (v * off.width + u) * 4
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          // 陆地偏暖：红通道高于蓝通道；海洋是蓝通道占优
          if (!(r > b * 1.04 && r + g + b > 64)) continue
          const big = (Math.round(x) + Math.round(y)) % 7 === 0
          dots.push({ mx: x, my: y, size: big ? 2.9 : 2.1 })
        }
      }
      dotsRef.current = dots
      assemble(0)
    }

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 翻页即散开重组
  useEffect(() => {
    if (dotsRef.current.length) assemble(index)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  /** 散开 → 聚合：每个点有独立的起点偏移与延迟 */
  function assemble(to: number) {
    const canvas = canvasRef.current
    const dots = dotsRef.current
    if (!canvas || !dots.length) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    cancelAnimationFrame(frameRef.current)
    const { width, height, originX, originY, mapWidth, dpr } = layoutRef.current
    const from = shiftRef.current
    shiftRef.current = to
    // 每次翻页按方向累积一段经度偏移，翻完后地图就停在新的位置
    offsetRef.current += (to - from) * 30
    const offset = offsetRef.current

    const seeds = dots.map(() => ({
      ox: (Math.random() - 0.5) * 86,
      oy: (Math.random() - 0.5) * 86,
      delay: Math.random() * 260,
      scale: 0.45 + Math.random() * 0.75,
    }))
    // 地图随翻页轻微横移，像世界在转动
    const startedAt = performance.now()

    const draw = (now: number) => {
      const elapsed = now - startedAt
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i]
        const seed = seeds[i]
        const local = Math.min(1, Math.max(0, (elapsed - seed.delay) / (ASSEMBLE - 260)))
        const eased = 1 - Math.pow(1 - local, 3)
        const spread = 1 - eased
        // 经度方向循环，越界的大陆从另一侧接回
        const wrapped = ((((dot.mx + offset) % mapWidth) + mapWidth) % mapWidth)
        const x = originX + wrapped + seed.ox * spread
        const y = originY + dot.my + seed.oy * spread
        const size = dot.size * (0.4 + 0.6 * eased) * seed.scale
        ctx.globalAlpha = 0.12 + 0.88 * eased
        ctx.fillStyle = `rgb(${TONE})`
        ctx.fillRect(x - size / 2, y - size / 2, size, size)
      }
      ctx.globalAlpha = 1

      if (elapsed < ASSEMBLE) {
        frameRef.current = requestAnimationFrame(draw)
      }
    }

    frameRef.current = requestAnimationFrame(draw)
  }

  return <canvas className="news-map" ref={canvasRef} aria-hidden="true" />
}

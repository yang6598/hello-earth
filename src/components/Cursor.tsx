import { useEffect, useRef } from 'react'

/** 可交互元素：悬停时光标环放大 */
const INTERACTIVE =
  'a, button, [role="button"], summary, label, .hud-btn, .city-disc, .intro-enter, .panel-drum, .news-drum'

/** 细十字 + 跟随环，替代系统箭头；触摸设备不启用 */
export default function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return

    const dot = dotRef.current
    const ring = ringRef.current
    if (!dot || !ring) return

    let targetX = window.innerWidth / 2
    let targetY = window.innerHeight / 2
    let ringX = targetX
    let ringY = targetY
    let hovered = false
    let frame = 0

    const onPointerMove = (event: PointerEvent) => {
      targetX = event.clientX
      targetY = event.clientY
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`

      const element = event.target instanceof Element ? event.target : null
      const nextHover = !!element?.closest(INTERACTIVE)
      if (nextHover !== hovered) {
        hovered = nextHover
        ring.classList.toggle('is-hover', hovered)
      }
      // 输入框里交还给系统文本光标
      document.body.classList.toggle('is-text-cursor', !!element?.closest('input, textarea'))
    }

    const render = () => {
      ringX += (targetX - ringX) * 0.18
      ringY += (targetY - ringY) * 0.18
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`
      frame = window.requestAnimationFrame(render)
    }

    document.body.classList.add('has-custom-cursor')
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    frame = window.requestAnimationFrame(render)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.cancelAnimationFrame(frame)
      document.body.classList.remove('has-custom-cursor', 'is-text-cursor')
    }
  }, [])

  return (
    <>
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
    </>
  )
}

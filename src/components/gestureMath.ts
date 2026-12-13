import type { NormalizedLandmark } from '@mediapipe/tasks-vision'

export type HandPose =
  | { kind: 'pinch' }
  | { kind: 'open' }
  | { kind: 'fist' }
  | { kind: 'point' }
  | { kind: 'none' }

const distance = (a: NormalizedLandmark, b: NormalizedLandmark) =>
  Math.hypot(a.x - b.x, a.y - b.y)

/** 掌心尺度：腕点到中指根部，用来消除远近带来的误差 */
function handScale(hand: NormalizedLandmark[]) {
  return Math.max(distance(hand[0], hand[9]), 0.001)
}

/** 用「指尖离掌根」与「第二关节离掌根」的比值判断伸直，比角度更抗抖动 */
function fingerExtended(hand: NormalizedLandmark[], mcp: number, pip: number, tip: number) {
  const tipToMcp = distance(hand[tip], hand[mcp])
  const pipToMcp = distance(hand[pip], hand[mcp])
  const tipToWrist = distance(hand[tip], hand[0])
  const pipToWrist = distance(hand[pip], hand[0])
  return tipToMcp > pipToMcp * 1.5 && tipToWrist > pipToWrist * 1.12
}

function thumbExtended(hand: NormalizedLandmark[]) {
  const scale = handScale(hand)
  return distance(hand[4], hand[17]) / scale > 0.95
}

export function classifyHand(hand: NormalizedLandmark[]): HandPose {
  const scale = handScale(hand)
  if (distance(hand[4], hand[8]) / scale < 0.38) return { kind: 'pinch' }

  const fingers = [
    fingerExtended(hand, 5, 6, 8),
    fingerExtended(hand, 9, 10, 12),
    fingerExtended(hand, 13, 14, 16),
    fingerExtended(hand, 17, 18, 20),
  ]
  const count = fingers.filter(Boolean).length

  if (count === 0) return { kind: 'fist' }
  if (count === 4 && thumbExtended(hand)) return { kind: 'open' }
  // 食指为主即可，允许中指略微伸出，避免指向时频繁丢失
  if (fingers[0] && count <= 2) return { kind: 'point' }
  return { kind: 'none' }
}

export function getPalmCenter(hand: NormalizedLandmark[]) {
  const points = [hand[0], hand[5], hand[9], hand[13], hand[17]]
  return points.reduce(
    (center, point) => ({
      x: center.x + point.x / points.length,
      y: center.y + point.y / points.length,
    }),
    { x: 0, y: 0 },
  )
}

/** 食指尖在画面中的位置（已按镜像修正），0~1 */
export function getPointAxis(hand: NormalizedLandmark[]) {
  return {
    x: 1 - hand[8].x,
    y: hand[8].y,
  }
}

const labels: Record<string, string> = {
  none: '等待手势',
  rotate: '食指指向 · 旋转',
  'zoom-in': '五指张开 · 放大',
  'zoom-out': '捏合 · 缩小',
  confirm: '双手张开 · 确认',
}

export function gestureLabel(key: string) {
  return labels[key] ?? '等待手势'
}

import { getMusicAnalyser } from './bgMusic'

const state = { energy: 0, pulse: 0 }
let bins: Uint8Array<ArrayBuffer> | null = null
let analyser: AnalyserNode | null = null
let lastBeat = 0

/** 每帧调用：从背景音乐取低频能量与重音脉冲（只取前几个低频 bin） */
export function updateAudioLevel(now: number) {
  if (!analyser) analyser = getMusicAnalyser()
  if (!analyser) {
    state.energy *= 0.94
    state.pulse *= 0.93
    return
  }
  if (!bins || bins.length !== analyser.frequencyBinCount) {
    bins = new Uint8Array(analyser.frequencyBinCount)
  }
  analyser.getByteFrequencyData(bins)

  let sum = 0
  for (let i = 1; i < 6; i += 1) sum += bins[i]
  // 背景音乐音量只有 0.22，信号幅度被同比例压低，这里做补偿
  const raw = Math.min(1, (sum / 5 / 255) * 4)

  // 上升快、下落慢，安静段落迅速回落
  state.energy += (raw - state.energy) * (raw > state.energy ? 0.32 : 0.08)

  // 重音判定：能量越过阈值且有明显跃升，间隔至少 240ms
  if (raw > 0.4 && raw - state.energy > 0.04 && now - lastBeat > 240) {
    state.pulse = 1
    lastBeat = now
  }
  state.pulse *= 0.94
}

export function getAudioState() {
  return state
}

/** 最近一帧的频谱数据，给右侧音波用 */
export function getSpectrum() {
  return bins
}

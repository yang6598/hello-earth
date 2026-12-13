/** 全局背景音乐：元素挂在 App 上，第二遍 CG 起替换原声，进入主界面后也一直循环 */
const MUSIC_VOLUME = 0.22

export function startBgMusic() {
  const audio = document.getElementById('bg-music') as HTMLAudioElement | null
  if (!audio) return
  audio.loop = true
  audio.volume = MUSIC_VOLUME
  if (!audio.paused) return
  audio.play().catch(() => {
    // 浏览器要求用户手势时，等第一次点击/按键再自动响起
    const resume = () => {
      audio.play().catch(() => {})
    }
    window.addEventListener('pointerdown', resume, { once: true })
    window.addEventListener('keydown', resume, { once: true })
  })
}

/** 一键静音 / 恢复背景音乐 */
export function setBgMuted(muted: boolean) {
  const audio = document.getElementById('bg-music') as HTMLAudioElement | null
  if (!audio) return
  audio.volume = muted ? 0 : MUSIC_VOLUME
  if (!muted && audio.paused) audio.play().catch(() => {})
}

let audioContext: AudioContext | null = null
let analyserNode: AnalyserNode | null = null

/** 背景音乐的实时频谱，沉浸模式的振幅用；首次调用时把播放器接进 Web Audio */
export function getMusicAnalyser(): AnalyserNode | null {
  const audio = document.getElementById('bg-music') as HTMLAudioElement | null
  if (!audio) return null

  if (!analyserNode) {
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return null

    audioContext = audioContext ?? new AudioCtor()
    const source = audioContext.createMediaElementSource(audio)
    analyserNode = audioContext.createAnalyser()
    analyserNode.fftSize = 128
    analyserNode.smoothingTimeConstant = 0.72
    source.connect(analyserNode)
    analyserNode.connect(audioContext.destination)
    if (audio.paused) audio.play().catch(() => {})
  }

  if (audioContext?.state === 'suspended') void audioContext.resume()
  return analyserNode
}

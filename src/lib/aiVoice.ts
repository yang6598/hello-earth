/**
 * 助手音色固定为 Xiaoxiao（微软自然女声）。
 * 若系统里存在多个版本，优先 Natural / Online 的那个；
 * 完全没有 Xiaoxiao 时，退回中文默认音色，保证仍能说话。
 */
const TARGET_VOICE = 'xiaoxiao'

function naturalScore(voice: SpeechSynthesisVoice) {
  const name = voice.name.toLowerCase()
  let score = 0
  if (name.includes('natural')) score += 2
  if (name.includes('online')) score += 1
  return score
}

export function applyAiVoice(utterance: SpeechSynthesisUtterance) {
  utterance.lang = 'zh-CN'
  utterance.pitch = 1
  utterance.rate = 1

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return

  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return

  const xiaoxiao = voices.filter((voice) => voice.name.toLowerCase().includes(TARGET_VOICE))
  const pool = xiaoxiao.length > 0
    ? xiaoxiao
    : voices.filter((voice) => voice.lang.toLowerCase().startsWith('zh'))

  const chosen = [...pool].sort((a, b) => naturalScore(b) - naturalScore(a))[0]
  if (chosen) {
    utterance.voice = chosen
    utterance.lang = chosen.lang
  }
}

type CaptionListener = (text: string | null) => void

let captionListener: CaptionListener | null = null
let captionToken = 0

/** 订阅字幕：任何地方的播报都会通过这里送到界面 */
export function setCaptionListener(listener: CaptionListener | null) {
  captionListener = listener
}

/** 把一段播报切成适合一屏阅读的字幕行 */
function splitCaption(text: string): string[] {
  const sentences = text
    .split(/(?<=[。！？])/u)
    .map((part) => part.trim())
    .filter(Boolean)
  const lines: string[] = []
  sentences.forEach((sentence) => {
    if (sentence.length <= 26) {
      lines.push(sentence)
      return
    }
    let buffer = ''
    sentence.split(/(?<=[，、；])/u).forEach((piece) => {
      if (buffer && buffer.length + piece.length > 26) {
        lines.push(buffer)
        buffer = piece
      } else {
        buffer += piece
      }
    })
    if (buffer) lines.push(buffer)
  })
  // 过短的碎片并入下一行，避免出现「第三条，」这种半截字幕
  const merged: string[] = []
  lines.forEach((line) => {
    const last = merged[merged.length - 1]
    if (last && last.length < 10 && last.length + line.length <= 32) {
      merged[merged.length - 1] = last + line
    } else {
      merged.push(line)
    }
  })
  return merged.length > 0 ? merged : [text]
}

/**
 * 让一句播报同步出电影字幕：优先跟随语音边界事件，没有边界时按字数估时推进。
 * 新的播报会接管字幕，旧的定时器不会误清。
 */
export function bindCaption(utterance: SpeechSynthesisUtterance, text: string) {
  if (!captionListener) return
  const lines = splitCaption(text)
  const token = ++captionToken
  let index = -1
  let timer = 0
  let boundaryUsed = false
  let done = false

  const emit = (value: string | null) => {
    if (token !== captionToken) return
    captionListener?.(value)
  }
  const show = (i: number) => {
    if (i === index) return
    index = i
    emit(lines[i] ?? null)
  }
  const clear = () => {
    if (done) return
    done = true
    window.clearTimeout(timer)
    emit(null)
  }

  show(0)
  const advance = (i: number) => {
    if (i >= lines.length) return
    timer = window.setTimeout(() => {
      if (done || boundaryUsed) return
      show(i)
      advance(i + 1)
    }, Math.max(1200, lines[i - 1].length * 190))
  }
  advance(1)

  utterance.onboundary = (event: SpeechSynthesisEvent) => {
    if (done || typeof event.charIndex !== 'number') return
    boundaryUsed = true
    window.clearTimeout(timer)
    let consumed = 0
    for (let i = 0; i < lines.length; i += 1) {
      consumed += lines[i].length
      if (event.charIndex < consumed) {
        show(i)
        return
      }
    }
  }
  utterance.addEventListener('end', clear)
  utterance.addEventListener('error', clear)
  // 个别环境不触发 end，兜底收掉字幕
  window.setTimeout(clear, Math.max(2600, text.length * 300 + 1500))
}

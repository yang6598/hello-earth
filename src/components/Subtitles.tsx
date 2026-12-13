interface SubtitlesProps {
  text: string | null
}

/** 电影字幕：智能体说话时在画面下方逐句浮现，不接收鼠标事件，不遮挡任何控件 */
export default function Subtitles({ text }: SubtitlesProps) {
  return (
    <div className="subtitle-layer" aria-live="polite" aria-atomic="true">
      {text && (
        <p className="subtitle-line" key={text}>
          {text}
        </p>
      )}
    </div>
  )
}

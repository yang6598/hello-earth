export interface NewsItem {
  title: string
  source: string
  publishedAt: Date | null
  link: string
}

const WORLD_RSS = 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=zh-CN&gl=CN&ceid=CN:zh-Hans'

/** 十分钟内复用同一批新闻，欢迎页与主界面抽屉共享 */
let cache: { at: number; items: NewsItem[] } | null = null
const CACHE_TTL = 10 * 60 * 1000

/** 五条世界新闻：Google News RSS 经 rss2json 转换，失败时抛出由界面降级 */
export async function fetchWorldNews(): Promise<NewsItem[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL) return cache.items
  const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(WORLD_RSS)}`)
  if (!res.ok) throw new Error('新闻服务暂时不可用')
  const data = (await res.json()) as {
    items?: { title?: string; author?: string; pubDate?: string; link?: string }[]
  }
  const items = (data.items ?? []).slice(0, 5).map((item) => {
    const raw = item.title ?? ''
    const source = item.author || raw.split(' - ').pop() || '世界新闻'
    return {
      title: raw.replace(/ - [^-]+$/, ''),
      source,
      publishedAt: item.pubDate ? new Date(item.pubDate.replace(' ', 'T')) : null,
      link: item.link ?? '',
    }
  })
  if (items.length === 0) throw new Error('暂无新闻')
  cache = { at: Date.now(), items }
  return items
}

export function relativeTime(date: Date | null) {
  if (!date) return ''
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000))
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  return `${Math.floor(hours / 24)} 天前`
}

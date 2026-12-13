export interface Attraction {
  name: string
  englishName: string
  description: string
  image: string
}

export interface City {
  id: string
  name: string
  chineseName: string
  country: string
  countryCode: string
  lat: number
  lon: number
  timeZone: string
  attractions: Attraction[]
}

const image = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=82`

export const cities: City[] = [
  {
    id: 'paris',
    name: 'Paris',
    chineseName: '巴黎',
    country: 'France',
    countryCode: 'FR',
    lat: 48.8566,
    lon: 2.3522,
    timeZone: 'Europe/Paris',
    attractions: [
      {
        name: '埃菲尔铁塔',
        englishName: 'Eiffel Tower',
        description: '巴黎最鲜明的城市符号，在 Champ de Mars 上俯瞰塞纳河与城市天际线。',
        image: image('photo-1502602898657-3e91760cbb34'),
      },
      {
        name: '卢浮宫',
        englishName: 'Musée du Louvre',
        description: '从古典宫殿到世界艺术殿堂，玻璃金字塔连接着历史与当代。',
        image: image('photo-1565099824688-e93eb20fe622'),
      },
    ],
  },
  {
    id: 'london',
    name: 'London',
    chineseName: '伦敦',
    country: 'United Kingdom',
    countryCode: 'UK',
    lat: 51.5072,
    lon: -0.1276,
    timeZone: 'Europe/London',
    attractions: [
      {
        name: '大本钟',
        englishName: 'Big Ben',
        description: '泰晤士河畔的哥特式钟楼，以整点钟声见证伦敦的日常。',
        image: image('photo-1529655683826-aba9b3e77383'),
      },
      {
        name: '伦敦塔桥',
        englishName: 'Tower Bridge',
        description: '蓝色悬索与双塔横跨河面，是维多利亚时代工程美学的代表。',
        image: image('photo-1513635269975-59663e0ac1ad'),
      },
    ],
  },
  {
    id: 'new-york',
    name: 'New York',
    chineseName: '纽约',
    country: 'United States',
    countryCode: 'US',
    lat: 40.7128,
    lon: -74.006,
    timeZone: 'America/New_York',
    attractions: [
      {
        name: '自由女神像',
        englishName: 'Statue of Liberty',
        description: '伫立在纽约港的自由象征，迎着海风眺望曼哈顿。',
        image: image('photo-1485738422979-f5c462d49f74'),
      },
      {
        name: '时代广场',
        englishName: 'Times Square',
        description: '霓虹、剧场与人流昼夜交汇，构成纽约最热烈的城市切片。',
        image: image('photo-1496442226666-8d4d0e62e6e9'),
      },
    ],
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    chineseName: '东京',
    country: 'Japan',
    countryCode: 'JP',
    lat: 35.6762,
    lon: 139.6503,
    timeZone: 'Asia/Tokyo',
    attractions: [
      {
        name: '东京塔',
        englishName: 'Tokyo Tower',
        description: '红白相间的电波塔，在都市灯火中勾勒出经典东京轮廓。',
        image: image('photo-1540959733332-eab4deabeeaf'),
      },
      {
        name: '浅草寺',
        englishName: 'Sensō-ji',
        description: '穿过雷门与仲见世街，在东京最古老的寺院感受江户风情。',
        image: image('photo-1545569341-9eb8b30979d9'),
      },
    ],
  },
  {
    id: 'beijing',
    name: 'Beijing',
    chineseName: '北京',
    country: 'China',
    countryCode: 'CN',
    lat: 39.9042,
    lon: 116.4074,
    timeZone: 'Asia/Shanghai',
    attractions: [
      {
        name: '故宫',
        englishName: 'The Palace Museum',
        description: '中轴线上的红墙金瓦，完整保留了明清宫殿的秩序与气韵。',
        image: image('photo-1547981609-4b6bfe67ca0b'),
      },
      {
        name: '长城',
        englishName: 'The Great Wall',
        description: '城墙随山脊绵延起伏，在广阔天地间展开壮阔的历史长卷。',
        image: image('photo-1508804185872-d7badad00f7d'),
      },
    ],
  },
  {
    id: 'shanghai',
    name: 'Shanghai',
    chineseName: '上海',
    country: 'China',
    countryCode: 'CN',
    lat: 31.2304,
    lon: 121.4737,
    timeZone: 'Asia/Shanghai',
    attractions: [
      {
        name: '东方明珠',
        englishName: 'Oriental Pearl Tower',
        description: '串联的球体与立柱形成未来感轮廓，是浦东天际线的标志。',
        image: image('photo-1474181487882-5abf3f0ba6c2'),
      },
      {
        name: '外滩',
        englishName: 'The Bund',
        description: '历史建筑群与陆家嘴隔江相望，日夜呈现不同的城市层次。',
        image: image('photo-1548919973-5cef591cdbc9'),
      },
    ],
  },
  {
    id: 'dubai',
    name: 'Dubai',
    chineseName: '迪拜',
    country: 'United Arab Emirates',
    countryCode: 'AE',
    lat: 25.2048,
    lon: 55.2708,
    timeZone: 'Asia/Dubai',
    attractions: [
      {
        name: '哈利法塔',
        englishName: 'Burj Khalifa',
        description: '逐级收分的摩天塔楼直入云端，重新定义沙漠城市的高度。',
        image: image('photo-1512453979798-5ea266f8880c'),
      },
      {
        name: '帆船酒店',
        englishName: 'Burj Al Arab',
        description: '如扬帆般的白色立面立于海岸，以大胆结构诠释阿拉伯待客之道。',
        image: image('photo-1518684079-3c830dcef090'),
      },
    ],
  },
  {
    id: 'rome',
    name: 'Rome',
    chineseName: '罗马',
    country: 'Italy',
    countryCode: 'IT',
    lat: 41.9028,
    lon: 12.4964,
    timeZone: 'Europe/Rome',
    attractions: [
      {
        name: '罗马斗兽场',
        englishName: 'Colosseum',
        description: '巨大的石质拱廊穿越千年，仍保留着古罗马公共生活的回声。',
        image: image('photo-1552832230-c0197dd311b5'),
      },
      {
        name: '特雷维喷泉',
        englishName: 'Trevi Fountain',
        description: '巴洛克雕塑与流动水景铺满宫墙，一枚硬币寄托重返罗马的愿望。',
        image: image('photo-1529260830199-42c24126f198'),
      },
    ],
  },
  {
    id: 'xian',
    name: "Xi'an",
    chineseName: '西安',
    country: 'China',
    countryCode: 'CN',
    lat: 34.3416,
    lon: 108.9398,
    timeZone: 'Asia/Shanghai',
    attractions: [
      {
        name: '兵马俑',
        englishName: 'Terracotta Army',
        description: '数千件陶俑列阵地下，每一张面孔都不重复，是秦帝国的地下军团。',
        image: '/attractions/xian-terracotta.jpg',
      },
      {
        name: '大雁塔',
        englishName: 'Giant Wild Goose Pagoda',
        description: '唐代砖塔层层收分，玄奘取经归来后在此译经藏卷。',
        image: '/attractions/xian-pagoda.jpg',
      },
    ],
  },
  {
    id: 'cairo',
    name: 'Cairo',
    chineseName: '开罗',
    country: 'Egypt',
    countryCode: 'EG',
    lat: 30.0444,
    lon: 31.2357,
    timeZone: 'Africa/Cairo',
    attractions: [
      {
        name: '吉萨金字塔',
        englishName: 'Great Pyramid of Giza',
        description: '四千五百年前的石质巨构，至今仍与沙漠天际线连成一体。',
        image: '/attractions/cairo-giza.jpg',
      },
      {
        name: '汗哈利利市场',
        englishName: 'Khan el-Khalili',
        description: '迷宫般的古老市集，铜器、香料与灯光在中世纪街巷里交错。',
        image: '/attractions/cairo-khan.jpg',
      },
    ],
  },
  {
    id: 'cape-town',
    name: 'Cape Town',
    chineseName: '开普敦',
    country: 'South Africa',
    countryCode: 'ZA',
    lat: -33.9249,
    lon: 18.4241,
    timeZone: 'Africa/Johannesburg',
    attractions: [
      {
        name: '桌山',
        englishName: 'Table Mountain',
        description: '山顶平坦如桌面，云雾铺开时像一张覆盖城市的毯子。',
        image: '/attractions/capetown-table.jpg',
      },
      {
        name: '好望角',
        englishName: 'Cape of Good Hope',
        description: '非洲大陆西南端的海角，两洋在此交汇，风浪常年不歇。',
        image: '/attractions/capetown-hope.jpg',
      },
    ],
  },
  {
    id: 'moscow',
    name: 'Moscow',
    chineseName: '莫斯科',
    country: 'Russia',
    countryCode: 'RU',
    lat: 55.7558,
    lon: 37.6173,
    timeZone: 'Europe/Moscow',
    attractions: [
      {
        name: '红场',
        englishName: 'Red Square',
        description: '克里姆林宫墙外的开阔广场，是俄罗斯历史与仪式的中心舞台。',
        image: '/attractions/moscow-redsquare.jpg',
      },
      {
        name: '圣瓦西里大教堂',
        englishName: "Saint Basil's Cathedral",
        description: '彩色洋葱顶簇拥成塔，像一座从童话里长出来的建筑。',
        image: '/attractions/moscow-basil.jpg',
      },
    ],
  },
  {
    id: 'singapore',
    name: 'Singapore',
    chineseName: '新加坡',
    country: 'Singapore',
    countryCode: 'SG',
    lat: 1.3521,
    lon: 103.8198,
    timeZone: 'Asia/Singapore',
    attractions: [
      {
        name: '滨海湾金沙',
        englishName: 'Marina Bay Sands',
        description: '三座塔楼托起空中花园，夜晚灯光把海湾切成几何形状。',
        image: '/attractions/singapore-mbs.jpg',
      },
      {
        name: '鱼尾狮',
        englishName: 'Merlion',
        description: '狮头鱼身的城市象征，向海湾不断吐出白色水柱。',
        image: '/attractions/singapore-merlion.jpg',
      },
    ],
  },
  {
    id: 'sydney',
    name: 'Sydney',
    chineseName: '悉尼',
    country: 'Australia',
    countryCode: 'AU',
    lat: -33.8688,
    lon: 151.2093,
    timeZone: 'Australia/Sydney',
    attractions: [
      {
        name: '悉尼歌剧院',
        englishName: 'Sydney Opera House',
        description: '贝壳形屋顶层层展开，是二十世纪最具辨识度的建筑之一。',
        image: '/attractions/sydney-opera.jpg',
      },
      {
        name: '海港大桥',
        englishName: 'Sydney Harbour Bridge',
        description: '钢铁拱桥横跨海港，攀上桥顶可以俯瞰整座城市。',
        image: '/attractions/sydney-bridge.jpg',
      },
    ],
  },
  {
    id: 'rio',
    name: 'Rio',
    chineseName: '里约热内卢',
    country: 'Brazil',
    countryCode: 'BR',
    lat: -22.9068,
    lon: -43.1729,
    timeZone: 'America/Sao_Paulo',
    attractions: [
      {
        name: '基督像',
        englishName: 'Christ the Redeemer',
        description: '张开双臂的巨型雕像立于山顶，俯瞰海湾与整座城市。',
        image: '/attractions/rio-christ.jpg',
      },
      {
        name: '科帕卡巴纳海滩',
        englishName: 'Copacabana Beach',
        description: '四公里长的弧形沙滩沿着海岸铺开，是里约最热闹的城市客厅。',
        image: '/attractions/rio-copacabana.jpg',
      },
    ],
  },
  {
    id: 'mcmurdo',
    name: 'McMurdo',
    chineseName: '麦克默多',
    country: 'Antarctica',
    countryCode: 'AQ',
    lat: -77.8419,
    lon: 166.6863,
    timeZone: 'Antarctica/McMurdo',
    attractions: [
      {
        name: '麦克默多站',
        englishName: 'McMurdo Station',
        description: '南极最大的科研站，红色建筑群在白色冰原上格外醒目。',
        image: '/attractions/antarctica-mcmurdo.jpg',
      },
      {
        name: '罗斯冰架',
        englishName: 'Ross Ice Shelf',
        description: '面积接近法国的巨大冰架，边缘不断崩解成冰山。',
        image: '/attractions/antarctica-ross.jpg',
      },
    ],
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    chineseName: '洛杉矶',
    country: 'United States',
    countryCode: 'US',
    lat: 34.0522,
    lon: -118.2437,
    timeZone: 'America/Los_Angeles',
    attractions: [
      {
        name: '好莱坞标志',
        englishName: 'Hollywood Sign',
        description: '山坡上的白色字母，是电影工业最直接的城市名片。',
        image: '/attractions/la-hollywood.jpg',
      },
      {
        name: '圣莫尼卡码头',
        englishName: 'Santa Monica Pier',
        description: '延伸进太平洋的木栈桥，尽头是摩天轮与落日。',
        image: '/attractions/la-santamonica.jpg',
      },
    ],
  },
]

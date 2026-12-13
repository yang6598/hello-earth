export interface CityGeo {
  continent: string
  continentEn: string
  climate: string
}

export const cityGeo: Record<string, CityGeo> = {
  paris: { continent: '欧洲', continentEn: 'EUROPE', climate: '温带海洋性气候' },
  london: { continent: '欧洲', continentEn: 'EUROPE', climate: '温带海洋性气候' },
  'new-york': { continent: '北美洲', continentEn: 'NORTH AMERICA', climate: '温带大陆性湿润气候' },
  tokyo: { continent: '亚洲', continentEn: 'ASIA', climate: '亚热带季风气候' },
  beijing: { continent: '亚洲', continentEn: 'ASIA', climate: '温带季风气候' },
  shanghai: { continent: '亚洲', continentEn: 'ASIA', climate: '亚热带季风气候' },
  dubai: { continent: '亚洲', continentEn: 'ASIA', climate: '热带沙漠气候' },
  rome: { continent: '欧洲', continentEn: 'EUROPE', climate: '地中海气候' },
  xian: { continent: '亚洲', continentEn: 'ASIA', climate: '温带季风气候' },
  cairo: { continent: '非洲', continentEn: 'AFRICA', climate: '热带沙漠气候' },
  'cape-town': { continent: '非洲', continentEn: 'AFRICA', climate: '地中海气候' },
  moscow: { continent: '欧洲', continentEn: 'EUROPE', climate: '温带大陆性气候' },
  singapore: { continent: '亚洲', continentEn: 'ASIA', climate: '热带雨林气候' },
  sydney: { continent: '大洋洲', continentEn: 'OCEANIA', climate: '亚热带湿润气候' },
  rio: { continent: '南美洲', continentEn: 'SOUTH AMERICA', climate: '热带草原气候' },
  mcmurdo: { continent: '南极洲', continentEn: 'ANTARCTICA', climate: '极地冰原气候' },
  'los-angeles': { continent: '北美洲', continentEn: 'NORTH AMERICA', climate: '地中海气候' },
}

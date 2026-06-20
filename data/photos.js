// 模特照片数据 — 读取自腾讯云 COS
// Photographer: Yiyi Wu

const { COS_BASE, buildUrl, buildPosterUrl, getFileType } = require('../utils/cos')

const tagsList = [
  ['时尚', '杂志'],
  ['高定', '秀场'],
  ['商业', '广告'],
  ['街拍', '日常'],
  ['妆容', '特写'],
  ['复古', '胶片'],
  ['极简', '肖像'],
  ['时装周', 'T台']
]

// 时尚编辑风格英文描述
const descriptions = [
  'Silk whispers against the architecture of midnight.',
  'A study in stillness — where light learns to be gentle.',
  'Porcelain skin meets the weight of winter air.',
  'The geometry of elegance, measured in shadow.',
  'Velvet darkness holds its breath between frames.',
  'An elegy woven in fabric, bone, and borrowed light.',
  'Where the body becomes a verb, silent and sure.',
  'Gilded edges blur into something like longing.',
  'The camera steals what the eye cannot keep.',
  'Between silhouette and surrender, a portrait breathes.',
  'Light fractures across skin like a half-remembered dream.',
  'The architecture of a glance, rebuilt in silver.',
  'Motion suspended — a whisper caught in amber.',
  'She wears stillness like a second skin.',
  'Against the grain of gravity, a quiet defiance.'
]

// 照片/视频清单 — 支持 jpg / heic / mp4
// type 由文件扩展名自动识别，无需手动指定
const photoFiles = [
  { file: '526.JPG',      width: 1282, height: 1710 },
  { file: 'IMG_4762.JPG', width: 1080, height: 1616 },
  { file: 'IMG_4914.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_4929.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_4945.HEIC', width: 4032, height: 3024 },
  { file: 'IMG_4958.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5022.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5023.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5062.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5094.HEIC', width: 5712, height: 4284 },
  // 上传 mp4 视频后在此添加：
  // { file: 'video1.mp4', width: 1080, height: 1920 },
]

function getStableLikes(seed, index) {
  let hash = index + 17
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 8900
  }
  return hash + 100
}

function resolvePhotos(dimCache) {
  return photoFiles.map((p, i) => {
    const dims = dimCache[p.file]
    const width = p.width || (dims && dims.width) || 750
    const height = p.height || (dims && dims.height) || 1000
    const type = getFileType(p.file)
    const baseLikes = p.likes || getStableLikes(p.file, i)
    return {
      id: `photo_${i + 1}`,
      type,
      url: type === 'video' ? `${COS_BASE}/${p.file}` : buildUrl(p.file),
      thumb: type === 'video' ? buildPosterUrl(p.file) : buildUrl(p.file),
      poster: type === 'video' ? buildPosterUrl(p.file) : '',
      width,
      height,
      ratio: height / width,
      title: p.title || `Look ${i + 1}`,
      photographer: 'Yiyi Wu',
      description: descriptions[i % descriptions.length],
      tags: p.tags || tagsList[i % tagsList.length],
      baseLikes,
      likes: baseLikes,
      liked: false,
      commentCount: 0,
      date: p.date || `2026-0${(i % 9) + 1}-${String((i % 28) + 1).padStart(2, '0')}`
    }
  })
}

function getPendingFiles(dimCache) {
  return photoFiles
    .filter(p => !p.width && !p.height && !dimCache[p.file])
    .map(p => p.file)
}

function generatePhotos(count, basePhotos) {
  if (!basePhotos || !basePhotos.length) return []
  const result = []
  const baseId = basePhotos.length
  for (let i = 0; i < count; i++) {
    const src = basePhotos[i % basePhotos.length]
    const baseLikes = getStableLikes(`${src.id}_${i}`, baseId + i)
    result.push({
      ...src,
      id: `photo_extra_${baseId + i + 1}`,
      title: `Look ${baseId + i + 1}`,
      photographer: 'Yiyi Wu',
      description: descriptions[(baseId + i) % descriptions.length],
      tags: tagsList[(baseId + i) % tagsList.length],
      baseLikes,
      likes: baseLikes,
      liked: false,
      commentCount: 0,
      date: `2026-0${((baseId + i) % 9) + 1}-${String(((baseId + i) % 28) + 1).padStart(2, '0')}`
    })
  }
  return result
}

module.exports = {
  photoFiles,
  resolvePhotos,
  getPendingFiles,
  generatePhotos
}

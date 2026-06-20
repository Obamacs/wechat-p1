const cloud = require('wx-server-sdk')
const crypto = require('crypto')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

const diaries = db.collection('couple_diaries')
const entries = db.collection('couple_diary_entries')
const sessions = db.collection('couple_diary_sessions')
const photos = db.collection('couple_album_photos')
const portfolioPhotos = db.collection('portfolio_photos')
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000
const ADMIN_OPENIDS = ['oEFpX3f9r0ydT1piktHwofVoDlCU']
const COS_BASE = 'https://photo-gallery-1302277750.cos.ap-guangzhou.myqcloud.com'
const COLLECTIONS = [
  'couple_diaries',
  'couple_diary_entries',
  'couple_diary_sessions',
  'couple_album_photos',
  'portfolio_photos'
]

const legacyTags = [
  ['时尚', '杂志'],
  ['高定', '秀场'],
  ['商业', '广告'],
  ['街拍', '日常'],
  ['妆容', '特写'],
  ['复古', '胶片'],
  ['极简', '肖像'],
  ['时装周', 'T台']
]

const legacyDescriptions = [
  'Silk whispers against the architecture of midnight.',
  'A study in stillness where light learns to be gentle.',
  'Porcelain skin meets the weight of winter air.',
  'The geometry of elegance, measured in shadow.',
  'Velvet darkness holds its breath between frames.',
  'An elegy woven in fabric, bone, and borrowed light.',
  'Where the body becomes a verb, silent and sure.',
  'Gilded edges blur into something like longing.',
  'The camera steals what the eye cannot keep.',
  'Between silhouette and surrender, a portrait breathes.'
]

const legacyPortfolioFiles = [
  { file: '526.JPG', width: 1282, height: 1710 },
  { file: 'IMG_4762.JPG', width: 1080, height: 1616 },
  { file: 'IMG_4914.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_4929.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_4945.HEIC', width: 4032, height: 3024 },
  { file: 'IMG_4958.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5022.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5023.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5062.HEIC', width: 5712, height: 4284 },
  { file: 'IMG_5094.HEIC', width: 5712, height: 4284 }
]

function ok(data = {}) {
  return { ok: true, ...data }
}

function fail(message, code = 'BAD_REQUEST') {
  return { ok: false, code, message }
}

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase()
}

function hashPassword(password, salt) {
  return crypto
    .createHash('sha256')
    .update(`${salt}:${password}`)
    .digest('hex')
}

function createToken() {
  return crypto.randomBytes(24).toString('hex')
}

function createCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.randomBytes(6)
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length]
  }
  return code
}

function cleanEntry(item) {
  return {
    id: item._id,
    text: item.text,
    createdAt: item.createdAt,
    createdBySelf: item.createdByOpenid === item.currentOpenid
  }
}

function cleanPhoto(item) {
  return {
    id: item._id,
    fileID: item.fileID,
    visibility: item.visibility,
    createdAt: item.createdAt,
    createdBySelf: item.createdByOpenid === item.currentOpenid
  }
}

function getSafeExt(filename) {
  const ext = String(filename || '').split('.').pop().toLowerCase()
  if (['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext)) return ext
  return 'jpg'
}

function buildLegacyUrl(file) {
  const url = `${COS_BASE}/${file}`
  const ext = file.split('.').pop().toLowerCase()
  if (ext === 'heic' || ext === 'heif') {
    return `${url}?imageMogr2/format/jpg`
  }
  return url
}

function isAdmin(openid) {
  return ADMIN_OPENIDS.includes(openid)
}

function cleanPortfolioPhoto(item) {
  return {
    id: item._id,
    source: item.source || 'cloud_upload',
    fileID: item.fileID,
    url: item.url || '',
    thumb: item.thumb || item.url || item.fileID || '',
    width: item.width,
    height: item.height,
    title: item.title,
    photographer: item.photographer || 'Yiyi Wu',
    description: item.description,
    tags: item.tags || [],
    status: item.status,
    showOnHome: item.showOnHome !== false,
    hidden: !!item.hidden,
    sort: Number(item.sort) || 1000,
    createdAt: item.createdAt,
    createdBySelf: item.createdByOpenid === item.currentOpenid
  }
}

async function getDiaryByCode(code) {
  const res = await diaries.where({ code }).limit(1).get()
  return res.data[0]
}

async function ensureCollections() {
  if (typeof db.createCollection !== 'function') return

  await Promise.all(COLLECTIONS.map(name =>
    db.createCollection(name).catch(error => {
      const message = error && (error.errMsg || error.message || '')
      if (message.includes('exist') || message.includes('collection already exists')) {
        return null
      }
      return null
    })
  ))
}

async function createSession(openid, coupleId) {
  const token = createToken()
  const now = new Date()
  await sessions.add({
    data: {
      token,
      coupleId,
      openid,
      createdAt: now,
      expiresAt: new Date(now.getTime() + SESSION_TTL)
    }
  })
  return token
}

async function verifySession(openid, token) {
  if (!token) return null

  const res = await sessions
    .where({
      token,
      openid,
      expiresAt: _.gt(new Date())
    })
    .limit(1)
    .get()

  return res.data[0] || null
}

async function createDiary(openid, event) {
  const password = String(event.password || '').trim()
  if (password.length < 4) return fail('密码至少 4 位')

  let code = ''
  for (let i = 0; i < 8; i++) {
    const nextCode = createCode()
    const existed = await getDiaryByCode(nextCode)
    if (!existed) {
      code = nextCode
      break
    }
  }
  if (!code) return fail('日记码生成失败，请重试', 'CODE_CONFLICT')

  const salt = crypto.randomBytes(16).toString('hex')
  const now = new Date()
  const created = await diaries.add({
    data: {
      code,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      memberOpenids: [openid],
      createdByOpenid: openid,
      createdAt: now,
      updatedAt: now
    }
  })
  const token = await createSession(openid, created._id)

  return ok({
    coupleId: created._id,
    code,
    token
  })
}

async function unlockDiary(openid, event) {
  const code = normalizeCode(event.code)
  const password = String(event.password || '').trim()
  if (!code) return fail('请输入日记码')
  if (password.length < 4) return fail('密码至少 4 位')

  const diary = await getDiaryByCode(code)
  if (!diary) return fail('日记码不存在', 'NOT_FOUND')

  const passwordHash = hashPassword(password, diary.passwordSalt)
  if (passwordHash !== diary.passwordHash) {
    return fail('密码不对', 'UNAUTHORIZED')
  }

  await diaries.doc(diary._id).update({
    data: {
      memberOpenids: _.addToSet(openid),
      updatedAt: new Date()
    }
  })

  const token = await createSession(openid, diary._id)
  return ok({
    coupleId: diary._id,
    code: diary.code,
    token
  })
}

async function listEntries(openid, event) {
  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const res = await entries
    .where({
      coupleId: session.coupleId,
      deleted: _.neq(true)
    })
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get()

  return ok({
    entries: res.data.map(item => cleanEntry({
      ...item,
      currentOpenid: openid
    }))
  })
}

async function addEntry(openid, event) {
  const text = String(event.text || '').trim()
  if (!text) return fail('内容不能为空')
  if (text.length > 2000) return fail('内容不能超过 2000 字')

  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const now = new Date()
  await entries.add({
    data: {
      coupleId: session.coupleId,
      text,
      createdByOpenid: openid,
      createdAt: now,
      updatedAt: now,
      deleted: false
    }
  })

  await diaries.doc(session.coupleId).update({
    data: { updatedAt: now }
  })

  return listEntries(openid, event)
}

async function deleteEntry(openid, event) {
  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const entryId = String(event.entryId || '')
  if (!entryId) return fail('缺少日记 ID')

  const current = await entries.doc(entryId).get().catch(() => null)
  if (!current || !current.data || current.data.coupleId !== session.coupleId) {
    return fail('日记不存在', 'NOT_FOUND')
  }

  await entries.doc(entryId).update({
    data: {
      deleted: true,
      deletedAt: new Date(),
      deletedByOpenid: openid
    }
  })

  return listEntries(openid, event)
}

async function prepareAlbumUpload(openid, event) {
  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const ext = getSafeExt(event.filename)
  const nonce = crypto.randomBytes(6).toString('hex')
  const cloudPath = `couple-albums/${session.coupleId}/${openid}/${Date.now()}-${nonce}.${ext}`

  return ok({ cloudPath })
}

async function listAlbumPhotos(openid, event) {
  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const res = await photos
    .where(_.or([
      {
        coupleId: session.coupleId,
        deleted: _.neq(true),
        visibility: 'couple'
      },
      {
        coupleId: session.coupleId,
        deleted: _.neq(true),
        createdByOpenid: openid
      }
    ]))
    .orderBy('createdAt', 'desc')
    .limit(80)
    .get()

  return ok({
    photos: res.data.map(item => cleanPhoto({
      ...item,
      currentOpenid: openid
    }))
  })
}

async function addAlbumPhoto(openid, event) {
  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const fileID = String(event.fileID || '').trim()
  const visibility = event.visibility === 'private' ? 'private' : 'couple'
  if (!fileID) return fail('缺少照片文件')

  const now = new Date()
  await photos.add({
    data: {
      coupleId: session.coupleId,
      fileID,
      visibility,
      createdByOpenid: openid,
      createdAt: now,
      updatedAt: now,
      deleted: false
    }
  })

  await diaries.doc(session.coupleId).update({
    data: { updatedAt: now }
  })

  return listAlbumPhotos(openid, event)
}

async function deleteAlbumPhoto(openid, event) {
  const session = await verifySession(openid, event.token)
  if (!session) return fail('请重新输入密码', 'SESSION_EXPIRED')

  const photoId = String(event.photoId || '')
  if (!photoId) return fail('缺少照片 ID')

  const current = await photos.doc(photoId).get().catch(() => null)
  if (!current || !current.data || current.data.coupleId !== session.coupleId) {
    return fail('照片不存在', 'NOT_FOUND')
  }
  if (current.data.createdByOpenid !== openid) {
    return fail('只能删除自己上传的照片', 'FORBIDDEN')
  }

  await photos.doc(photoId).update({
    data: {
      deleted: true,
      deletedAt: new Date(),
      deletedByOpenid: openid
    }
  })

  if (current.data.fileID) {
    await cloud.deleteFile({
      fileList: [current.data.fileID]
    }).catch(() => null)
  }

  return listAlbumPhotos(openid, event)
}

async function preparePortfolioUpload(openid, event) {
  const ext = getSafeExt(event.filename)
  const nonce = crypto.randomBytes(6).toString('hex')
  const cloudPath = `portfolio-submissions/${openid}/${Date.now()}-${nonce}.${ext}`

  return ok({ cloudPath })
}

async function listApprovedPortfolio(openid) {
  const res = await portfolioPhotos
    .where({
      status: 'approved',
      deleted: _.neq(true),
      showOnHome: true,
      hidden: _.neq(true)
    })
    .orderBy('sort', 'asc')
    .limit(80)
    .get()

  return ok({
    photos: res.data.map(item => cleanPortfolioPhoto({
      ...item,
      currentOpenid: openid
    }))
  })
}

async function submitPortfolioPhoto(openid, event) {
  const fileID = String(event.fileID || '').trim()
  if (!fileID) return fail('缺少照片文件')

  const width = Number(event.width) || 750
  const height = Number(event.height) || 1000
  const title = String(event.title || '').trim().slice(0, 40) || 'Untitled'
  const description = String(event.description || '').trim().slice(0, 200)
  const tags = Array.isArray(event.tags) ? event.tags.slice(0, 6).map(tag => String(tag).slice(0, 12)) : []
  const now = new Date()

  await portfolioPhotos.add({
    data: {
      source: 'cloud_upload',
      fileID,
      url: '',
      thumb: '',
      width,
      height,
      title,
      photographer: 'Mobile Upload',
      description,
      tags,
      status: 'pending',
      showOnHome: true,
      hidden: false,
      sort: 1000,
      visibility: 'public',
      createdByOpenid: openid,
      createdAt: now,
      updatedAt: now,
      deleted: false
    }
  })

  return listMinePortfolio(openid)
}

async function listMinePortfolio(openid) {
  const res = await portfolioPhotos
    .where({
      createdByOpenid: openid,
      deleted: _.neq(true)
    })
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get()

  return ok({
    photos: res.data.map(item => cleanPortfolioPhoto({
      ...item,
      currentOpenid: openid
    }))
  })
}

async function requireAdmin(openid) {
  if (!isAdmin(openid)) return fail('没有审核权限', 'FORBIDDEN')
  return null
}

async function listPortfolioPending(openid) {
  const denied = await requireAdmin(openid)
  if (denied) return denied

  const res = await portfolioPhotos
    .where({
      status: 'pending',
      deleted: _.neq(true)
    })
    .orderBy('createdAt', 'desc')
    .limit(80)
    .get()

  return ok({
    photos: res.data.map(item => cleanPortfolioPhoto({
      ...item,
      currentOpenid: openid
    }))
  })
}

async function listPortfolioManage(openid) {
  const denied = await requireAdmin(openid)
  if (denied) return denied

  const res = await portfolioPhotos
    .where({
      deleted: _.neq(true)
    })
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get()

  return ok({
    photos: res.data.map(item => cleanPortfolioPhoto({
      ...item,
      currentOpenid: openid
    }))
  })
}

async function updatePortfolioStatus(openid, event, status) {
  const denied = await requireAdmin(openid)
  if (denied) return denied

  const photoId = String(event.photoId || '')
  if (!photoId) return fail('缺少作品 ID')

  const now = new Date()
  const data = {
    status,
    reviewedAt: now,
    reviewedByOpenid: openid,
    updatedAt: now
  }
  if (status === 'approved') {
    data.approvedAt = now
  }

  await portfolioPhotos.doc(photoId).update({
    data
  })

  return listPortfolioManage(openid)
}

async function togglePortfolioHome(openid, event) {
  const denied = await requireAdmin(openid)
  if (denied) return denied

  const photoId = String(event.photoId || '')
  if (!photoId) return fail('缺少作品 ID')

  const current = await portfolioPhotos.doc(photoId).get().catch(() => null)
  if (!current || !current.data) return fail('作品不存在', 'NOT_FOUND')

  await portfolioPhotos.doc(photoId).update({
    data: {
      hidden: !current.data.hidden,
      showOnHome: current.data.hidden,
      updatedAt: new Date()
    }
  })

  return listPortfolioManage(openid)
}

async function seedLegacyPortfolio(openid) {
  const denied = await requireAdmin(openid)
  if (denied) return denied

  const existed = await portfolioPhotos
    .where({
      source: 'legacy_cos',
      deleted: _.neq(true)
    })
    .limit(100)
    .get()
  const existedKeys = {}
  existed.data.forEach(item => {
    existedKeys[item.legacyKey] = true
  })

  const now = new Date()
  let created = 0

  for (let i = 0; i < legacyPortfolioFiles.length; i++) {
    const item = legacyPortfolioFiles[i]
    const legacyKey = item.file
    if (existedKeys[legacyKey]) continue

    const url = buildLegacyUrl(item.file)
    await portfolioPhotos.add({
      data: {
        source: 'legacy_cos',
        legacyKey,
        fileID: '',
        url,
        thumb: url,
        width: item.width,
        height: item.height,
        title: `Look ${i + 1}`,
        photographer: 'Yiyi Wu',
        description: legacyDescriptions[i % legacyDescriptions.length],
        tags: legacyTags[i % legacyTags.length],
        status: 'approved',
        showOnHome: true,
        hidden: false,
        visibility: 'public',
        sort: i + 1,
        createdByOpenid: 'legacy',
        reviewedByOpenid: openid,
        createdAt: now,
        updatedAt: now,
        approvedAt: now,
        deleted: false
      }
    })
    created++
  }

  const result = await listPortfolioManage(openid)
  return {
    ...result,
    seeded: created
  }
}

async function deletePortfolioPhoto(openid, event) {
  const denied = await requireAdmin(openid)
  if (denied) return denied

  const photoId = String(event.photoId || '')
  if (!photoId) return fail('缺少作品 ID')

  const current = await portfolioPhotos.doc(photoId).get().catch(() => null)
  if (!current || !current.data) return fail('作品不存在', 'NOT_FOUND')

  await portfolioPhotos.doc(photoId).update({
    data: {
      deleted: true,
      deletedAt: new Date(),
      deletedByOpenid: openid
    }
  })

  if (current.data.fileID) {
    await cloud.deleteFile({
      fileList: [current.data.fileID]
    }).catch(() => null)
  }

  return listPortfolioManage(openid)
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action

  try {
    await ensureCollections()

    if (action === 'whoami') return ok({ openid: OPENID, isAdmin: isAdmin(OPENID) })
    if (action === 'create') return createDiary(OPENID, event)
    if (action === 'unlock') return unlockDiary(OPENID, event)
    if (action === 'list') return listEntries(OPENID, event)
    if (action === 'add') return addEntry(OPENID, event)
    if (action === 'delete') return deleteEntry(OPENID, event)
    if (action === 'albumPrepareUpload') return prepareAlbumUpload(OPENID, event)
    if (action === 'albumList') return listAlbumPhotos(OPENID, event)
    if (action === 'albumAdd') return addAlbumPhoto(OPENID, event)
    if (action === 'albumDelete') return deleteAlbumPhoto(OPENID, event)
    if (action === 'portfolioPrepareUpload') return preparePortfolioUpload(OPENID, event)
    if (action === 'portfolioSubmit') return submitPortfolioPhoto(OPENID, event)
    if (action === 'portfolioListMine') return listMinePortfolio(OPENID)
    if (action === 'portfolioListApproved') return listApprovedPortfolio(OPENID)
    if (action === 'portfolioListPending') return listPortfolioPending(OPENID)
    if (action === 'portfolioListManage') return listPortfolioManage(OPENID)
    if (action === 'portfolioSeedLegacy') return seedLegacyPortfolio(OPENID)
    if (action === 'portfolioApprove') return updatePortfolioStatus(OPENID, event, 'approved')
    if (action === 'portfolioReject') return updatePortfolioStatus(OPENID, event, 'rejected')
    if (action === 'portfolioToggleHome') return togglePortfolioHome(OPENID, event)
    if (action === 'portfolioDelete') return deletePortfolioPhoto(OPENID, event)
    return fail('未知操作')
  } catch (error) {
    console.error(error)
    return fail('服务暂时不可用', 'INTERNAL_ERROR')
  }
}

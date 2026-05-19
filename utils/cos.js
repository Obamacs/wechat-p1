// COS 工具函数 — URL 构建 & 图片信息获取

const COS_BASE = 'https://photo-gallery-1302277750.cos.ap-guangzhou.myqcloud.com'

// 判断文件类型
function getFileType(filename) {
  const ext = filename.split('.').pop().toLowerCase()
  if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)) return 'video'
  return 'image'
}

// 构建可访问的图片 URL — HEIC 通过 CI 实时转为 JPG
function buildUrl(filename) {
  const url = `${COS_BASE}/${filename}`
  const ext = filename.split('.').pop().toLowerCase()
  if (ext === 'heic' || ext === 'heif') {
    return `${url}?imageMogr2/format/jpg`
  }
  return url
}

// 构建视频封面图 URL — COS CI 截取第 1 秒
function buildPosterUrl(filename) {
  return `${COS_BASE}/${filename}?ci-process=snapshot&time=1&format=jpg`
}

// 构建 imageInfo URL
function infoUrl(filename) {
  const base = `${COS_BASE}/${filename}`
  const ext = filename.split('.').pop().toLowerCase()
  if (ext === 'heic' || ext === 'heif') {
    return `${base}?imageMogr2/format/jpg|imageInfo`
  }
  return `${base}?imageInfo`
}

// 通过 CI imageInfo API 获取图片尺寸
function fetchImageInfo(filename) {
  return new Promise((resolve) => {
    wx.request({
      url: infoUrl(filename),
      success: (res) => {
        if (res.statusCode === 200 && res.data) {
          resolve({
            width: Number(res.data.width),
            height: Number(res.data.height)
          })
        } else {
          resolve(null)
        }
      },
      fail: () => resolve(null)
    })
  })
}

// 批量获取图片尺寸
function fetchAllDimensions(files) {
  return Promise.all(files.map(fetchImageInfo)).then(results => {
    const map = {}
    files.forEach((f, i) => {
      if (results[i]) map[f] = results[i]
    })
    return map
  })
}

module.exports = {
  COS_BASE,
  getFileType,
  buildUrl,
  buildPosterUrl,
  fetchImageInfo,
  fetchAllDimensions
}

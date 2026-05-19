const { resolvePhotos, getPendingFiles } = require('./data/photos')
const { fetchAllDimensions } = require('./utils/cos')

App({
  globalData: {
    statusBarHeight: 0,
    navBarHeight: 44,
    totalNavHeight: 0,
    screenWidth: 375,
    screenHeight: 667,
    columnWidth: 0,
    photos: []
  },

  onLaunch() {
    const info = wx.getSystemInfoSync()
    this.globalData.statusBarHeight = info.statusBarHeight
    this.globalData.screenWidth = info.screenWidth
    this.globalData.screenHeight = info.screenHeight
    this.globalData.totalNavHeight = info.statusBarHeight + 44

    const gap = 8
    const padding = 12
    this.globalData.columnWidth = (info.screenWidth - padding * 2 - gap) / 2

    // 初始化照片数据
    this.initPhotos()
  },

  initPhotos() {
    const dimCache = wx.getStorageSync('photo_dims') || {}
    this.globalData.photos = resolvePhotos(dimCache)

    // 异步拉取缺失的图片尺寸
    const pending = getPendingFiles(dimCache)
    if (pending.length) {
      fetchAllDimensions(pending).then(newDims => {
        Object.assign(dimCache, newDims)
        wx.setStorageSync('photo_dims', dimCache)
        this.globalData.photos = resolvePhotos(dimCache)

        const pages = getCurrentPages()
        const current = pages[pages.length - 1]
        if (current && current.onPhotosUpdated) {
          current.onPhotosUpdated(this.globalData.photos)
        }
      })
    }
  }
})

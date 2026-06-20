const { resolvePhotos, getPendingFiles } = require('./data/photos')
const { fetchAllDimensions } = require('./utils/cos')
const { initCloud } = require('./utils/cloud')

App({
  globalData: {
    statusBarHeight: 0,
    navBarHeight: 44,
    totalNavHeight: 0,
    screenWidth: 375,
    screenHeight: 667,
    columnWidth: 0,
    photos: [],
    // 缓存 hydrated 版本，避免重复读取 storage
    _photosHydrated: false,
    _likedMapCache: null,
    _commentsMapCache: null
  },

  onLaunch() {
    initCloud()

    const { statusBarHeight, screenWidth, screenHeight } = wx.getWindowInfo()
    this.globalData.statusBarHeight = statusBarHeight
    this.globalData.screenWidth = screenWidth
    this.globalData.screenHeight = screenHeight
    this.globalData.totalNavHeight = statusBarHeight + 44

    const gap = 8
    const padding = 12
    this.globalData.columnWidth = (screenWidth - padding * 2 - gap) / 2

    // 初始化照片数据
    this.initPhotos()
  },

  // 获取点赞映射（带缓存）
  getLikedMap() {
    if (!this.globalData._likedMapCache) {
      this.globalData._likedMapCache = wx.getStorageSync('liked_map') || {}
    }
    return this.globalData._likedMapCache
  },

  // 获取评论映射（带缓存）
  getCommentsMap() {
    if (!this.globalData._commentsMapCache) {
      this.globalData._commentsMapCache = wx.getStorageSync('photo_comments') || {}
    }
    return this.globalData._commentsMapCache
  },

  // 刷新存储缓存（在外部修改 storage 后调用）
  refreshStorageCache() {
    this.globalData._likedMapCache = null
    this.globalData._commentsMapCache = null
  },

  initPhotos() {
    const dimCache = wx.getStorageSync('photo_dims') || {}
    this.globalData.photos = this.hydratePhotos(resolvePhotos(dimCache))
    this.globalData._photosHydrated = true

    // 异步拉取缺失的图片尺寸
    const pending = getPendingFiles(dimCache)
    if (pending.length) {
      fetchAllDimensions(pending).then(newDims => {
        Object.assign(dimCache, newDims)
        wx.setStorageSync('photo_dims', dimCache)
        // 清除 hydration 缓存，强制重新计算
        this.globalData._photosHydrated = false
        this.globalData.photos = this.hydratePhotos(resolvePhotos(dimCache))
        this.globalData._photosHydrated = true

        // 通知当前页面更新
        const pages = getCurrentPages()
        const current = pages[pages.length - 1]
        if (current && typeof current.onPhotosUpdated === 'function') {
          current.onPhotosUpdated(this.globalData.photos)
        }
      }).catch(() => {
        // COS 图片尺寸获取失败不影响基本使用
        console.warn('[App] Failed to fetch image dimensions from COS')
      })
    }
  },

  hydratePhotos(photos) {
    // 如果已经 hydrate 过且传入的是同一个数组引用，跳过
    if (this.globalData._photosHydrated) {
      return photos
    }

    const likedMap = this.getLikedMap()
    const commentsMap = this.getCommentsMap()

    return photos.map(photo => {
      const liked = !!likedMap[photo.id]
      const commentCount = commentsMap[photo.id] ? commentsMap[photo.id].length : 0
      const baseLikes = photo.baseLikes || photo.likes || 0

      return {
        ...photo,
        baseLikes,
        liked,
        likes: baseLikes + (liked ? 1 : 0),
        commentCount
      }
    })
  }
})

const app = getApp()

Page({
  data: {
    allPhotos: [],
    photos: [],
    leftColumn: [],
    rightColumn: [],
    loading: false,
    refreshing: false,
    columnWidth: 0,
    cloudPhotos: [],
    loadFailed: false,
    activeFilter: '全部',
    filterTags: ['全部','时尚','高定','街拍','肖像','商业','复古','时装周','极简','妆容'],
    // 骨架屏占位数量
    skeletonCount: 6
  },

  onLoad() {
    this.setData({ columnWidth: app.globalData.columnWidth })
    this.loadPhotos(true)
  },

  onShow() {
    // 从详情页返回时，同步点赞状态
    const pages = getCurrentPages()
    if (pages.length > 1) {
      app.refreshStorageCache()
      this.syncLikeStatus()
    }
  },

  onPhotosUpdated(photos) {
    this.setData({ allPhotos: photos, cloudPhotos: photos })
    this.applyFilter(this.data.activeFilter)
  },

  // 同步点赞状态但保留本地修改
  syncLikeStatus() {
    const likedMap = app.getLikedMap()
    const hasChanges = this.data.allPhotos.some(p => {
      const stored = !!likedMap[p.id]
      return stored !== p.liked
    })
    if (!hasChanges) return

    const updateList = (list) => list.map(p => ({
      ...p,
      liked: !!likedMap[p.id],
      likes: (p.baseLikes || p.likes || 0) + (likedMap[p.id] ? 1 : 0)
    }))

    this.setData({
      allPhotos: updateList(this.data.allPhotos),
      leftColumn: updateList(this.data.leftColumn),
      rightColumn: updateList(this.data.rightColumn),
      photos: updateList(this.data.photos)
    })
  },

  normalizePortfolioPhoto(photo) {
    const width = Number(photo.width) || 750
    const height = Number(photo.height) || 1000
    const baseLikes = 100
    const imageUrl = photo.fileID || photo.url || photo.thumb

    return {
      id: `portfolio_${photo.id}`,
      type: 'image',
      url: imageUrl,
      thumb: photo.thumb || imageUrl,
      poster: '',
      width,
      height,
      ratio: height / width,
      title: photo.title || 'Untitled',
      photographer: photo.photographer || 'Yiyi Wu',
      description: photo.description || 'Submitted from mobile.',
      tags: photo.tags && photo.tags.length ? photo.tags : ['时尚'],
      baseLikes,
      likes: baseLikes,
      liked: false,
      commentCount: 0,
      date: '2026'
    }
  },

  loadApprovedPortfolio() {
    if (!wx.cloud) return Promise.resolve([])

    return wx.cloud.callFunction({
      name: 'coupleDiary',
      data: { action: 'portfolioListApproved' }
    }).then(res => {
      const result = res.result || {}
      if (!result.ok) {
        this.setData({ loadFailed: true })
        return []
      }
      this.setData({ loadFailed: false })
      return (result.photos || []).map(p => this.normalizePortfolioPhoto(p))
    }).catch(() => {
      this.setData({ loadFailed: true })
      return []
    })
  },

  // 加载照片 — 移除人为 setTimeout 延迟
  loadPhotos(refresh = false) {
    if (this.data.loading) return

    this.setData({ loading: true })
    if (refresh) {
      wx.showNavigationBarLoading()
    }

    this.loadApprovedPortfolio().then(cloudPhotos => {
      wx.hideNavigationBarLoading()
      this.setData({
        cloudPhotos,
        allPhotos: cloudPhotos,
        loading: false,
        refreshing: false
      })
      this.applyFilter(this.data.activeFilter)
      if (refresh) {
        wx.stopPullDownRefresh()
      }
    }).catch(() => {
      wx.hideNavigationBarLoading()
      this.setData({
        loading: false,
        refreshing: false,
        loadFailed: true
      })
      if (refresh) {
        wx.stopPullDownRefresh()
      }
    })
  },

  // 点击筛选
  onFilterTap(e) {
    const filter = e.currentTarget.dataset.filter
    if (filter === this.data.activeFilter) return
    this.setData({ activeFilter: filter })
    this.applyFilter(filter)
  },

  // 按分类筛选并重新分列
  applyFilter(filter) {
    const likedMap = app.getLikedMap()
    const all = this.data.allPhotos.map(p => ({
      ...p,
      liked: !!likedMap[p.id],
      likes: (p.baseLikes || p.likes || 0) + (likedMap[p.id] ? 1 : 0)
    }))

    let filtered
    if (filter === '全部') {
      filtered = all
    } else {
      filtered = all.filter(p => p.tags && p.tags.includes(filter))
    }

    const { left, right } = this.splitToColumns(filtered)
    this.setData({
      photos: filtered,
      leftColumn: left,
      rightColumn: right
    })
  },

  // 瀑布流分列 — 按视觉高度（ratio）贪心分配
  splitToColumns(photos) {
    const left = []
    const right = []
    let leftH = 0
    let rightH = 0
    photos.forEach(p => {
      if (leftH <= rightH) {
        left.push(p)
        leftH += p.ratio
      } else {
        right.push(p)
        rightH += p.ratio
      }
    })
    return { left, right }
  },

  onPullDownRefresh() {
    this.setData({ refreshing: true })
    this.loadPhotos(true)
  },

  onPhotoTap(e) {
    const { photo } = e.detail
    // 使用 wx.previewImage 预览，支持左右滑动
    wx.previewImage({
      urls: this.data.photos.map(item => item.url),
      current: photo.url
    })
    // 预加载相邻图片
    this.preloadAdjacent(photo.id)
  },

  onPhotoComment(e) {
    wx.showToast({ title: '云端作品暂未开放评论', icon: 'none' })
  },

  onPhotoLike(e) {
    const { photo } = e.detail
    const likedMap = app.getLikedMap()
    const newLiked = !photo.liked

    likedMap[photo.id] = newLiked
    wx.setStorageSync('liked_map', likedMap)
    app.refreshStorageCache()

    const updateList = (list) =>
      list.map(p =>
        p.id === photo.id
          ? {
              ...p,
              liked: newLiked,
              likes: (p.baseLikes || p.likes || 0) + (newLiked ? 1 : 0)
            }
          : p
      )

    this.setData({
      allPhotos: updateList(this.data.allPhotos),
      leftColumn: updateList(this.data.leftColumn),
      rightColumn: updateList(this.data.rightColumn),
      photos: updateList(this.data.photos)
    })

    // 轻振动反馈
    wx.vibrateShort({ type: 'light' })
  },

  preloadAdjacent(currentId) {
    const { photos } = this.data
    const idx = photos.findIndex(p => p.id === currentId)
    if (idx === -1) return
    const adjacent = [photos[idx - 1], photos[idx + 1]].filter(Boolean)
    adjacent.forEach(p => {
      if (p.type !== 'video') {
        wx.getImageInfo({ src: p.url })
      }
    })
  },

  onAboutTap() {
    wx.navigateTo({ url: '/pages/about/about' })
  },

  onDiaryTap() {
    wx.navigateTo({ url: '/pages/diary/diary' })
  },

  onUploadTap() {
    wx.navigateTo({ url: '/pages/upload/upload' })
  },

  onAdminTap() {
    wx.navigateTo({ url: '/pages/admin/admin' })
  },

  onRetryLoad() {
    this.loadPhotos(true)
  },

  onShareAppMessage() {
    return {
      title: 'Yiyi Wu · Portfolio',
      path: '/pages/index/index'
    }
  }
})

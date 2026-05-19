Page({
  data: {
    allPhotos: [],
    photos: [],
    leftColumn: [],
    rightColumn: [],
    loading: false,
    refreshing: false,
    columnWidth: 0,
    activeFilter: '全部'
  },

  onLoad() {
    const app = getApp()
    this.setData({ columnWidth: app.globalData.columnWidth })
    this.loadPhotos(true)
  },

  onShow() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      this.refreshLikeStatus()
    }
  },

  onPhotosUpdated(photos) {
    this.data.allPhotos = photos
    this.applyFilter(this.data.activeFilter)
  },

  // 加载照片
  loadPhotos(refresh = false) {
    if (this.data.loading) return

    const app = getApp()
    this.setData({ loading: true })

    setTimeout(() => {
      const likedMap = wx.getStorageSync('liked_map') || {}
      const merged = app.globalData.photos.map(p => ({
        ...p,
        liked: !!likedMap[p.id]
      }))
      this.data.allPhotos = merged
      this.setData({
        loading: false,
        refreshing: false
      })
      this.applyFilter(this.data.activeFilter)
    }, refresh ? 600 : 400)
  },

  // 点击筛选
  onFilterTap(e) {
    const filter = e.currentTarget.dataset.filter
    if (filter === this.data.activeFilter) return
    this.setData({ activeFilter: filter })
    this.applyFilter(filter)
  },

  // 按分类筛选并重新分列（同步点赞 & 评论状态）
  applyFilter(filter) {
    const likedMap = wx.getStorageSync('liked_map') || {}
    const gPhotos = getApp().globalData.photos
    const gMap = {}
    gPhotos.forEach(p => { gMap[p.id] = p.commentCount })

    const all = this.data.allPhotos.map(p => ({
      ...p,
      liked: !!likedMap[p.id],
      commentCount: gMap[p.id] !== undefined ? gMap[p.id] : p.commentCount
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

  // 瀑布流分列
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
    wx.stopPullDownRefresh()
  },

  onPhotoTap(e) {
    const { photo } = e.detail
    wx.navigateTo({
      url: `/pages/detail/detail?id=${photo.id}`,
      success: () => {
        this.preloadAdjacent(photo.id)
      }
    })
  },

  onPhotoComment(e) {
    const { photo } = e.detail
    wx.navigateTo({
      url: `/pages/detail/detail?id=${photo.id}&openComments=1`
    })
  },

  onPhotoLike(e) {
    const { photo } = e.detail
    const likedMap = wx.getStorageSync('liked_map') || {}
    const newLiked = !photo.liked

    likedMap[photo.id] = newLiked
    wx.setStorageSync('liked_map', likedMap)

    const updateList = (list) =>
      list.map(p =>
        p.id === photo.id
          ? { ...p, liked: newLiked, likes: p.likes + (newLiked ? 1 : -1) }
          : p
      )

    this.setData({
      leftColumn: updateList(this.data.leftColumn),
      rightColumn: updateList(this.data.rightColumn),
      photos: updateList(this.data.photos)
    })

    wx.showToast({
      title: newLiked ? '已收藏' : '已取消',
      icon: 'none',
      duration: 1000
    })
  },

  refreshLikeStatus() {
    const likedMap = wx.getStorageSync('liked_map') || {}
    const gPhotos = getApp().globalData.photos
    const gMap = {}
    gPhotos.forEach(p => { gMap[p.id] = p.commentCount })

    const updateList = (list) =>
      list.map(p => ({
        ...p,
        liked: !!likedMap[p.id],
        commentCount: gMap[p.id] !== undefined ? gMap[p.id] : p.commentCount
      }))

    this.setData({
      leftColumn: updateList(this.data.leftColumn),
      rightColumn: updateList(this.data.rightColumn),
      photos: updateList(this.data.photos)
    })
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

  onShareAppMessage() {
    return {
      title: 'Yiyi Wu · Portfolio',
      path: '/pages/index/index'
    }
  }
})

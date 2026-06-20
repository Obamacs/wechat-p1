const app = getApp()

Page({
  data: {
    currentIndex: 0,
    photo: null,
    photos: [],
    showInfo: false,
    liked: false,
    likes: 0,
    comments: [],
    commentText: '',
    // 双击检测
    _lastTapTime: 0
  },

  onLoad(options) {
    const { id } = options

    // 确保 photos 数据是最新的
    const allPhotos = app.globalData.photos.map(p => ({
      ...p,
      loaded: false
    }))

    const idx = allPhotos.findIndex(p => p.id === id)
    const i = idx >= 0 ? idx : 0
    const currentPhoto = allPhotos[i]

    this.setData({
      photos: allPhotos,
      currentIndex: i,
      photo: currentPhoto,
      liked: currentPhoto.liked,
      likes: currentPhoto.likes
    })

    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })

    this.loadComments(currentPhoto.id)

    if (options.openComments) {
      // 延迟展开评论区，等渲染完成
      setTimeout(() => {
        this.setData({ showInfo: true })
      }, 500)
    }

    this.preloadNeighbors(i)
  },

  // 加载评论
  loadComments(photoId) {
    const all = wx.getStorageSync('photo_comments') || {}
    const comments = all[photoId] || []
    this.setData({ comments, commentText: '' })
  },

  // 图片加载完成
  onImgLoad(e) {
    const index = e.currentTarget.dataset.index
    if (index !== undefined && this.data.photos[index]) {
      this.setData({ [`photos[${index}].loaded`]: true })
    }
  },

  // 滑动切换
  onSwiperChange(e) {
    const index = e.detail.current
    const photo = this.data.photos[index]

    if (!photo) return

    this.setData({
      currentIndex: index,
      photo,
      liked: photo.liked,
      likes: photo.likes,
      showInfo: false,
      commentText: ''
    })

    this.loadComments(photo.id)
    this.preloadNeighbors(index)
  },

  // 切换信息面板
  toggleInfo() {
    this.setData({ showInfo: !this.data.showInfo })
  },

  // 双击点赞 — 在 swiper 中检测
  onSwiperTap(e) {
    const now = Date.now()
    const last = this.data._lastTapTime
    this.data._lastTapTime = now

    if (last && now - last < 300) {
      // 双击 — 切换点赞
      this.onLike()
      // 重置防止三连击
      this.data._lastTapTime = 0
    }
  },

  // 点赞
  onLike() {
    const { photo, liked } = this.data
    const likedMap = wx.getStorageSync('liked_map') || {}
    const newLiked = !liked

    likedMap[photo.id] = newLiked
    wx.setStorageSync('liked_map', likedMap)
    app.refreshStorageCache()

    const baseLikes = photo.baseLikes || photo.likes || 0
    const newLikes = baseLikes + (newLiked ? 1 : 0)
    const idx = this.data.photos.findIndex(p => p.id === photo.id)

    const update = {
      liked: newLiked,
      likes: newLikes,
      'photo.liked': newLiked,
      'photo.likes': newLikes
    }
    if (idx >= 0) {
      update[`photos[${idx}].liked`] = newLiked
      update[`photos[${idx}].likes`] = newLikes
    }

    this.setData(update)
    wx.vibrateShort({ type: 'light' })
    wx.showToast({
      title: newLiked ? '♥ Liked' : 'Unliked',
      icon: 'none',
      duration: 800
    })
  },

  // 评论输入
  onCommentInput(e) {
    this.setData({ commentText: e.detail.value })
  },

  // 发送评论
  onSendComment() {
    const text = this.data.commentText.trim()
    if (!text) return

    const { photo } = this.data
    const all = wx.getStorageSync('photo_comments') || {}
    const list = all[photo.id] || []

    const now = new Date()
    const time = `${now.getMonth() + 1}-${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

    list.unshift({
      id: `c_${Date.now()}`,
      text,
      time
    })

    all[photo.id] = list
    wx.setStorageSync('photo_comments', all)
    app.refreshStorageCache()

    // 更新当前页数据
    const idx = this.data.photos.findIndex(p => p.id === photo.id)
    const update = {
      comments: list,
      commentText: '',
      'photo.commentCount': list.length
    }
    if (idx >= 0) {
      update[`photos[${idx}].commentCount`] = list.length
    }
    this.setData(update)

    wx.vibrateShort({ type: 'light' })
  },

  // 下载图片
  onDownload() {
    const { photo } = this.data
    if (!photo || !photo.url) return
    if (photo.type === 'video') {
      wx.showToast({ title: 'Video cannot be saved', icon: 'none' })
      return
    }

    wx.showLoading({ title: 'Saving...' })
    wx.downloadFile({
      url: photo.url,
      success: (res) => {
        if (res.statusCode === 200) {
          wx.saveImageToPhotosAlbum({
            filePath: res.tempFilePath,
            success: () => {
              wx.hideLoading()
              wx.showToast({ title: 'Saved', icon: 'success' })
            },
            fail: () => {
              wx.hideLoading()
              wx.showToast({ title: 'Need album permission', icon: 'none' })
            }
          })
        } else {
          wx.hideLoading()
          wx.showToast({ title: 'Download failed', icon: 'none' })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: 'Download failed', icon: 'none' })
      }
    })
  },

  onBack() {
    wx.navigateBack({ delta: 1 })
  },

  preloadNeighbors(index) {
    const { photos } = this.data
    const neighbors = [photos[index - 1], photos[index + 1]].filter(Boolean)
    neighbors.forEach(p => {
      if (p.type !== 'video') {
        wx.getImageInfo({ src: p.url })
      }
    })
  },

  // 阻止 swiper 上的事件冒泡
  preventBubble() {},

  onShareAppMessage() {
    const { photo } = this.data
    return {
      title: photo ? `${photo.title} · ${photo.photographer}` : 'Yiyi Wu Portfolio',
      path: `/pages/detail/detail?id=${photo ? photo.id : ''}`,
      imageUrl: photo ? photo.thumb : ''
    }
  },

  onShareTimeline() {
    const { photo } = this.data
    return {
      title: photo ? `${photo.title} · ${photo.photographer}` : 'Yiyi Wu Portfolio',
      imageUrl: photo ? photo.thumb : ''
    }
  }
})

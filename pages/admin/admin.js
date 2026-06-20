const { normalizePhoto } = require('../../utils/helpers')

Page({
  data: {
    loading: false,
    photos: [],
    denied: false,
    openid: ''
  },

  onLoad() {
    this.loadIdentity()
    this.loadPending()
  },

  callAdmin(action, data = {}) {
    if (!wx.cloud) {
      return Promise.resolve({ ok: false, message: '当前基础库不支持云开发' })
    }

    return wx.cloud.callFunction({
      name: 'coupleDiary',
      data: { action, ...data }
    }).then(res => res.result || { ok: false, message: '服务无响应' })
      .catch(() => ({ ok: false, message: '云函数调用失败' }))
  },

  loadPending() {
    if (this.data.loading) return
    this.setData({ loading: true, denied: false })
    wx.showNavigationBarLoading()
    this.callAdmin('portfolioListManage').then(result => {
      wx.hideNavigationBarLoading()
      this.setData({ loading: false })
      if (!result.ok) {
        this.setData({ denied: result.code === 'FORBIDDEN' })
        wx.showToast({ title: result.message, icon: 'none' })
        return
      }
      this.setData({
        photos: (result.photos || []).map(p => {
          const normalized = normalizePhoto(p, { status: true, short: true })
          normalized.tagsText = p.tags && p.tags.length ? p.tags.join(' / ') : 'NO TAGS'
          normalized.imageUrl = p.fileID || p.url || p.thumb
          normalized.toggleText = p.hidden ? 'SHOW' : 'HIDE'
          return normalized
        })
      })
    }).catch(() => {
      wx.hideNavigationBarLoading()
      this.setData({ loading: false })
    })
  },

  loadIdentity() {
    this.callAdmin('whoami').then(result => {
      if (!result.ok) return
      this.setData({ openid: result.openid || '' })
    })
  },

  updatePhoto(photoId, action) {
    if (this.data.loading) return
    this.setData({ loading: true })
    this.callAdmin(action, { photoId }).then(result => {
      this.setData({ loading: false })
      if (!result.ok) {
        wx.showToast({ title: result.message, icon: 'none' })
        return
      }
      this.setData({
        photos: (result.photos || []).map(p => {
          const normalized = normalizePhoto(p, { status: true, short: true })
          normalized.tagsText = p.tags && p.tags.length ? p.tags.join(' / ') : 'NO TAGS'
          normalized.imageUrl = p.fileID || p.url || p.thumb
          normalized.toggleText = p.hidden ? 'SHOW' : 'HIDE'
          return normalized
        })
      })
    })
  },

  onApprove(e) {
    this.updatePhoto(e.currentTarget.dataset.id, 'portfolioApprove')
  },

  onReject(e) {
    this.updatePhoto(e.currentTarget.dataset.id, 'portfolioReject')
  },

  onToggleHome(e) {
    this.updatePhoto(e.currentTarget.dataset.id, 'portfolioToggleHome')
  },

  onSeedLegacy() {
    if (this.data.loading) return

    wx.showModal({
      title: '导入旧作品？',
      content: '会把当前 COS 作品写入云数据库，已导入过的作品不会重复导入。',
      confirmText: '导入',
      confirmColor: '#C9A96E',
      success: (res) => {
        if (!res.confirm) return
        this.setData({ loading: true })
        this.callAdmin('portfolioSeedLegacy').then(result => {
          this.setData({ loading: false })
          if (!result.ok) {
            wx.showToast({ title: result.message, icon: 'none' })
            return
          }
          wx.showToast({ title: `已导入 ${result.seeded || 0} 张`, icon: 'none' })
          this.loadPending()
        })
      }
    })
  },

  onDelete(e) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '删除这条投稿？',
      content: '会删除审核记录和云存储文件。',
      confirmText: '删除',
      confirmColor: '#C9A96E',
      success: (res) => {
        if (!res.confirm) return
        this.updatePhoto(id, 'portfolioDelete')
      }
    })
  },

  onRefresh() {
    this.loadPending()
  },

  onPreview(e) {
    const { index } = e.currentTarget.dataset
    const urls = this.data.photos.map(item => item.imageUrl)
    wx.previewImage({ urls, current: urls[index] })
  },

  onCopyOpenid() {
    if (!this.data.openid) {
      wx.showToast({ title: 'OpenID 未加载', icon: 'none' })
      return
    }
    wx.setClipboardData({ data: this.data.openid })
    wx.showToast({ title: '已复制', icon: 'none' })
  }
})

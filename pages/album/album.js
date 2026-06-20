const { normalizePhoto } = require('../../utils/helpers')

const TOKEN_KEY = 'couple_diary_token'
const CODE_KEY = 'couple_diary_code'

Page({
  data: {
    token: '',
    diaryCode: '',
    loading: false,
    uploading: false,
    visibility: 'couple',
    photos: []
  },

  onLoad() {
    const token = wx.getStorageSync(TOKEN_KEY) || ''
    const diaryCode = wx.getStorageSync(CODE_KEY) || ''
    this.setData({ token, diaryCode })
    if (!token) {
      wx.showToast({ title: '请先进入情侣空间', icon: 'none' })
      return
    }
    this.loadPhotos()
  },

  callDiary(action, data = {}) {
    if (!wx.cloud) {
      return Promise.resolve({ ok: false, message: '当前基础库不支持云开发' })
    }

    return wx.cloud.callFunction({
      name: 'coupleDiary',
      data: { action, ...data }
    }).then(res => res.result || { ok: false, message: '服务无响应' })
      .catch(() => ({ ok: false, message: '云函数调用失败' }))
  },

  setBusy(loading) {
    this.setData({ loading })
  },

  handleSessionError(result) {
    if (result.code === 'SESSION_EXPIRED') {
      wx.removeStorageSync(TOKEN_KEY)
    }
    wx.showToast({ title: result.message, icon: 'none' })
  },

  onVisibilityTap(e) {
    if (this.data.uploading) return
    this.setData({ visibility: e.currentTarget.dataset.visibility })
  },

  loadPhotos() {
    if (!this.data.token || this.data.loading) return
    this.setBusy(true)
    this.callDiary('albumList', { token: this.data.token }).then(result => {
      this.setBusy(false)
      if (!result.ok) {
        this.handleSessionError(result)
        return
      }
      this.setData({
        photos: (result.photos || []).map(p => normalizePhoto(p, { owner: true, privacy: true, short: true }))
      })
    })
  },

  onChooseImages() {
    if (!this.data.token || this.data.uploading) return

    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const files = res.tempFiles || []
        if (!files.length) return
        this.uploadFiles(files)
      }
    })
  },

  uploadFiles(files) {
    this.setData({ uploading: true })
    this.uploadBatch(files, 0)
  },

  // 使用迭代而非递归避免栈溢出
  uploadBatch(files, startIndex) {
    const uploadOne = (index) => {
      if (index >= files.length) {
        this.setData({ uploading: false })
        this.loadPhotos()
        wx.showToast({ title: '上传完成', icon: 'success' })
        return
      }

      const filePath = files[index].tempFilePath
      const filename = filePath.split('/').pop()

      this.callDiary('albumPrepareUpload', {
        token: this.data.token,
        filename
      }).then(result => {
        if (!result.ok) {
          this.setData({ uploading: false })
          this.handleSessionError(result)
          return
        }

        wx.cloud.uploadFile({
          cloudPath: result.cloudPath,
          filePath,
          success: (uploadRes) => {
            this.callDiary('albumAdd', {
              token: this.data.token,
              fileID: uploadRes.fileID,
              visibility: this.data.visibility
            }).then(addResult => {
              if (!addResult.ok) {
                this.setData({ uploading: false })
                this.handleSessionError(addResult)
                return
              }
              this.setData({
                photos: (addResult.photos || []).map(p => normalizePhoto(p, { owner: true, privacy: true, short: true }))
              })
              // 使用 setTimeout 将下一次上传放入微任务队列
              setTimeout(() => uploadOne(index + 1), 50)
            })
          },
          fail: () => {
            this.setData({ uploading: false })
            wx.showToast({ title: '上传失败', icon: 'none' })
          }
        })
      })
    }

    uploadOne(startIndex)
  },

  onPreviewPhoto(e) {
    const { index } = e.currentTarget.dataset
    const urls = this.data.photos.map(photo => photo.fileID)
    wx.previewImage({ urls, current: urls[index] })
  },

  onDeletePhoto(e) {
    const { id, index } = e.currentTarget.dataset
    const photo = this.data.photos[index]
    if (!photo || !photo.createdBySelf) {
      wx.showToast({ title: '只能删除自己上传的照片', icon: 'none' })
      return
    }

    wx.showModal({
      title: '删除这张照片？',
      content: '只能删除自己上传的照片，删除后无法在相册中恢复。',
      confirmText: '删除',
      confirmColor: '#C9A96E',
      success: (res) => {
        if (!res.confirm) return
        this.setBusy(true)
        this.callDiary('albumDelete', { token: this.data.token, photoId: id }).then(result => {
          this.setBusy(false)
          if (!result.ok) {
            this.handleSessionError(result)
            return
          }
          this.setData({
            photos: (result.photos || []).map(p => normalizePhoto(p, { owner: true, privacy: true, short: true }))
          })
        })
      }
    })
  },

  onRefreshPhotos() {
    this.loadPhotos()
  }
})

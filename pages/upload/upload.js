const { normalizePhoto } = require('../../utils/helpers')

const TAGS = ['时尚', '高定', '街拍', '肖像', '商业', '复古', '时装周', '极简', '妆容']

Page({
  data: {
    tags: TAGS.map(name => ({ name, selected: name === '时尚' })),
    selectedTags: ['时尚'],
    title: '',
    description: '',
    selectedFiles: [],
    submitting: false,
    uploadProgress: '',
    myPhotos: []
  },

  onLoad() {
    this.loadMine()
  },

  callPortfolio(action, data = {}) {
    if (!wx.cloud) {
      return Promise.resolve({ ok: false, message: '当前基础库不支持云开发' })
    }

    return wx.cloud.callFunction({
      name: 'coupleDiary',
      data: { action, ...data }
    }).then(res => res.result || { ok: false, message: '服务无响应' })
      .catch(() => ({ ok: false, message: '云函数调用失败' }))
  },

  onTitleInput(e) {
    this.setData({ title: e.detail.value })
  },

  onDescriptionInput(e) {
    this.setData({ description: e.detail.value })
  },

  onTagTap(e) {
    const tag = e.currentTarget.dataset.tag
    const selected = this.data.selectedTags.slice()
    const index = selected.indexOf(tag)
    if (index >= 0) {
      selected.splice(index, 1)
    } else if (selected.length < 6) {
      selected.push(tag)
    }
    this.setData({
      selectedTags: selected,
      tags: TAGS.map(name => ({
        name,
        selected: selected.indexOf(name) >= 0
      }))
    })
  },

  onChooseImages() {
    if (this.data.submitting) return
    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        this.setData({
          selectedFiles: res.tempFiles || []
        })
      }
    })
  },

  getImageInfo(filePath) {
    return new Promise(resolve => {
      wx.getImageInfo({
        src: filePath,
        success: resolve,
        fail: () => resolve({ width: 750, height: 1000 })
      })
    })
  },

  onSubmit() {
    if (this.data.submitting) return
    if (!this.data.selectedFiles.length) {
      wx.showToast({ title: '请选择照片', icon: 'none' })
      return
    }
    if (!this.data.selectedTags.length) {
      wx.showToast({ title: '至少选择一个标签', icon: 'none' })
      return
    }

    this.setData({ submitting: true })
    this.submitBatch(0)
  },

  submitBatch(startIndex) {
    const files = this.data.selectedFiles

    const submitOne = (index) => {
      if (index >= files.length) {
        this.setData({
          submitting: false,
          selectedFiles: [],
          uploadProgress: '',
          title: '',
          description: ''
        })
        this.loadMine()
        wx.vibrateShort({ type: 'medium' })
        wx.showToast({ title: '已提交审核', icon: 'success' })
        return
      }

      const filePath = files[index].tempFilePath
      const filename = filePath.split('/').pop()
      this.setData({ uploadProgress: `${index + 1}/${files.length}` })

      Promise.all([
        this.getImageInfo(filePath),
        this.callPortfolio('portfolioPrepareUpload', { filename })
      ]).then(([info, prepared]) => {
        if (!prepared.ok) {
          this.setData({ submitting: false, uploadProgress: '' })
          wx.showToast({ title: prepared.message, icon: 'none' })
          return
        }

        wx.cloud.uploadFile({
          cloudPath: prepared.cloudPath,
          filePath,
          success: (uploadRes) => {
            this.callPortfolio('portfolioSubmit', {
              fileID: uploadRes.fileID,
              width: info.width,
              height: info.height,
              title: this.data.title,
              description: this.data.description,
              tags: this.data.selectedTags
            }).then(result => {
              if (!result.ok) {
                this.setData({ submitting: false, uploadProgress: '' })
                wx.showToast({ title: result.message, icon: 'none' })
                return
              }
              this.setData({
                myPhotos: (result.photos || []).map(p => normalizePhoto(p, { status: true, short: true }))
              })
              setTimeout(() => submitOne(index + 1), 50)
            })
          },
          fail: () => {
            this.setData({ submitting: false, uploadProgress: '' })
            wx.showToast({ title: '上传失败', icon: 'none' })
          }
        })
      })
    }

    submitOne(startIndex)
  },

  loadMine() {
    wx.showNavigationBarLoading()
    this.callPortfolio('portfolioListMine').then(result => {
      wx.hideNavigationBarLoading()
      if (!result.ok) return
      this.setData({
        myPhotos: (result.photos || []).map(p => normalizePhoto(p, { status: true, short: true }))
      })
    }).catch(() => {
      wx.hideNavigationBarLoading()
    })
  }
})

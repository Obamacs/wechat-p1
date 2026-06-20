const { modelProfile } = require('../../data/model')

Page({
  data: {
    model: modelProfile,
    statsEntries: [],
    fadeIn: false
  },

  onLoad() {
    const entries = Object.entries(modelProfile.stats).map(([key, val]) => ({
      key,
      ...val
    }))
    this.setData({ statsEntries: entries })

    // 延迟触发入场动画
    setTimeout(() => {
      this.setData({ fadeIn: true })
    }, 120)
  },

  onShareAppMessage() {
    return {
      title: `${this.data.model.name} · Model Profile`,
      path: '/pages/about/about'
    }
  },

  onViewPortfolio() {
    wx.navigateBack({ delta: 1 })
  },

  onShareTimeline() {
    return {
      title: `${this.data.model.name} · Model Profile`
    }
  }
})

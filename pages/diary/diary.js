const { normalizeEntry } = require('../../utils/helpers')

const CODE_KEY = 'couple_diary_code'
const TOKEN_KEY = 'couple_diary_token'

Page({
  data: {
    mode: 'create',
    hasLocalSpace: false,
    unlocked: false,
    loading: false,
    password: '',
    confirmPassword: '',
    codeInput: '',
    diaryCode: '',
    token: '',
    draft: '',
    canSave: false,
    entries: []
  },

  onLoad() {
    const diaryCode = wx.getStorageSync(CODE_KEY) || ''
    const token = wx.getStorageSync(TOKEN_KEY) || ''
    this.setData({
      hasLocalSpace: !!diaryCode,
      mode: diaryCode ? 'unlock' : 'create',
      diaryCode,
      codeInput: diaryCode,
      token
    })
  },

  callDiary(action, data = {}) {
    if (!wx.cloud) {
      return Promise.resolve({
        ok: false,
        message: '当前基础库不支持云开发'
      })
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

  saveSession(result) {
    wx.setStorageSync(CODE_KEY, result.code)
    wx.setStorageSync(TOKEN_KEY, result.token)
    this.setData({
      hasLocalSpace: true,
      unlocked: true,
      diaryCode: result.code,
      codeInput: result.code,
      token: result.token,
      password: '',
      confirmPassword: '',
      entries: []
    })
  },

  onModeCreate() {
    if (this.data.loading) return
    this.setData({
      mode: 'create',
      password: '',
      confirmPassword: '',
      codeInput: ''
    })
  },

  onModeJoin() {
    if (this.data.loading) return
    this.setData({
      mode: 'join',
      password: '',
      confirmPassword: '',
      codeInput: ''
    })
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value })
  },

  onConfirmPasswordInput(e) {
    this.setData({ confirmPassword: e.detail.value })
  },

  onCodeInput(e) {
    this.setData({ codeInput: e.detail.value.toUpperCase() })
  },

  onUnlock() {
    const { mode } = this.data
    if (mode === 'create') {
      this.createSpace()
    } else {
      this.unlockSpace()
    }
  },

  createSpace() {
    const password = this.data.password.trim()
    const confirmPassword = this.data.confirmPassword.trim()

    if (password.length < 4) {
      wx.showToast({ title: '密码至少 4 位', icon: 'none' })
      return
    }
    if (password !== confirmPassword) {
      wx.showToast({ title: '两次密码不一致', icon: 'none' })
      return
    }

    this.setBusy(true)
    this.callDiary('create', { password }).then(result => {
      this.setBusy(false)
      if (!result.ok) {
        wx.showToast({ title: result.message, icon: 'none' })
        return
      }
      this.saveSession(result)
      wx.showModal({
        title: '情侣空间已创建',
        content: `日记码：${result.code}\n把日记码和密码告诉对方，对方即可加入。`,
        showCancel: false,
        confirmColor: '#C9A96E'
      })
    })
  },

  unlockSpace() {
    const code = this.data.codeInput.trim().toUpperCase()
    const password = this.data.password.trim()

    if (!code) {
      wx.showToast({ title: '请输入日记码', icon: 'none' })
      return
    }
    if (password.length < 4) {
      wx.showToast({ title: '密码至少 4 位', icon: 'none' })
      return
    }

    this.setBusy(true)
    this.callDiary('unlock', { code, password }).then(result => {
      if (!result.ok) {
        this.setBusy(false)
        wx.showToast({ title: result.message, icon: 'none' })
        return
      }
      this.saveSession(result)
      this.loadEntries(true)
    })
  },

  loadEntries(keepLoading = false) {
    const token = this.data.token || wx.getStorageSync(TOKEN_KEY)
    if (!token) return

    if (!keepLoading) this.setBusy(true)
    this.callDiary('list', { token }).then(result => {
      this.setBusy(false)
      if (!result.ok) {
        this.handleSessionError(result)
        return
      }
      this.setData({
        entries: (result.entries || []).map(normalizeEntry)
      })
    })
  },

  handleSessionError(result) {
    if (result.code === 'SESSION_EXPIRED') {
      wx.removeStorageSync(TOKEN_KEY)
      this.setData({
        unlocked: false,
        token: '',
        password: '',
        mode: 'unlock'
      })
    }
    wx.showToast({ title: result.message, icon: 'none' })
  },

  onDraftInput(e) {
    const draft = e.detail.value
    this.setData({
      draft,
      canSave: !!draft.trim()
    })
  },

  onSaveEntry() {
    const text = this.data.draft.trim()
    if (!text || this.data.loading) return

    this.setBusy(true)
    this.callDiary('add', { token: this.data.token, text }).then(result => {
      this.setBusy(false)
      if (!result.ok) {
        this.handleSessionError(result)
        return
      }
      this.setData({
        draft: '',
        canSave: false,
        entries: (result.entries || []).map(normalizeEntry)
      })
      wx.vibrateShort({ type: 'light' })
      wx.showToast({ title: '已保存', icon: 'success' })
    })
  },

  onDeleteEntry(e) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '删除这条日记？',
      content: '删除后两个人都看不到。',
      confirmText: '删除',
      confirmColor: '#C9A96E',
      success: (res) => {
        if (!res.confirm) return
        this.setBusy(true)
        this.callDiary('delete', { token: this.data.token, entryId: id }).then(result => {
          this.setBusy(false)
          if (!result.ok) {
            this.handleSessionError(result)
            return
          }
          this.setData({
            entries: (result.entries || []).map(normalizeEntry)
          })
        })
      }
    })
  },

  onCopyCode() {
    if (!this.data.diaryCode) return
    wx.setClipboardData({ data: this.data.diaryCode })
    wx.showToast({ title: '已复制', icon: 'none' })
  },

  onRefreshEntries() {
    if (this.data.loading) return
    this.loadEntries()
  },

  onOpenAlbum() {
    wx.navigateTo({ url: '/pages/album/album' })
  },

  onLock() {
    wx.removeStorageSync(TOKEN_KEY)
    this.setData({
      unlocked: false,
      token: '',
      password: '',
      confirmPassword: '',
      draft: '',
      canSave: false,
      mode: 'unlock'
    })
  },

  onForgetLocalSpace() {
    wx.showModal({
      title: '清除本机日记码？',
      content: '只会清除当前手机的入口记录，云端日记不会删除。',
      confirmText: '清除',
      confirmColor: '#C9A96E',
      success: (res) => {
        if (!res.confirm) return
        wx.removeStorageSync(CODE_KEY)
        wx.removeStorageSync(TOKEN_KEY)
        this.setData({
          mode: 'create',
          hasLocalSpace: false,
          unlocked: false,
          password: '',
          confirmPassword: '',
          codeInput: '',
          diaryCode: '',
          token: '',
          entries: []
        })
      }
    })
  }
})

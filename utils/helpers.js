// 共享工具函数 — 消除各页面间的代码重复

/**
 * 将不同格式的日期值统一转为 Date 对象
 */
function toDate(value) {
  if (!value) return new Date()
  if (value instanceof Date) return value
  if (value.$date) return new Date(value.$date)
  return new Date(value)
}

/**
 * 格式化为 YYYY.MM.DD
 */
function formatDate(date) {
  const d = toDate(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}.${month}.${day}`
}

/**
 * 格式化为 MM.DD
 */
function formatShortDate(date) {
  const d = toDate(date)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${month}.${day}`
}

/**
 * 格式化为 HH:MM
 */
function formatTime(date) {
  const d = toDate(date)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

/**
 * 标准化日记条目
 */
function normalizeEntry(entry) {
  const createdAt = toDate(entry.createdAt)
  return {
    ...entry,
    date: formatDate(createdAt),
    time: formatTime(createdAt),
    authorLabel: entry.createdBySelf ? 'YOU' : 'PARTNER'
  }
}

/**
 * 标准化照片（Album/Upload 通用）
 */
function normalizePhoto(photo, opts = {}) {
  const createdAt = toDate(photo.createdAt)
  const result = {
    ...photo,
    date: opts.short ? formatShortDate(createdAt) : formatDate(createdAt)
  }
  if (opts.owner) result.ownerLabel = photo.createdBySelf ? 'YOU' : 'PARTNER'
  if (opts.privacy) result.privacyLabel = photo.visibility === 'private' ? 'PRIVATE' : 'COUPLE'
  if (opts.status) {
    result.statusLabel = photo.hidden
      ? 'HIDDEN'
      : photo.status === 'approved'
        ? 'APPROVED'
        : photo.status === 'rejected'
          ? 'REJECTED'
          : 'PENDING'
  }
  return result
}

/**
 * 防抖 — 用于输入框等高频事件
 */
function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

/**
 * 节流 — 用于滚动等高频事件
 */
function throttle(fn, interval = 200) {
  let last = 0
  return function (...args) {
    const now = Date.now()
    if (now - last >= interval) {
      last = now
      fn.apply(this, args)
    }
  }
}

module.exports = {
  toDate,
  formatDate,
  formatShortDate,
  formatTime,
  normalizeEntry,
  normalizePhoto,
  debounce,
  throttle
}

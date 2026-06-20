const CLOUD_ENV = 'cloud1-d2gj5bhgi6f52de39'

function initCloud() {
  if (!wx.cloud) return false

  wx.cloud.init({
    env: CLOUD_ENV || undefined,
    traceUser: true
  })
  return true
}

module.exports = {
  CLOUD_ENV,
  initCloud
}

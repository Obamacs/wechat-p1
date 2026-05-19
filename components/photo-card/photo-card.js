Component({
  properties: {
    photo: {
      type: Object,
      value: {}
    }
  },

  data: {
    imgLoaded: false
  },

  methods: {
    onImgLoad() {
      this.setData({ imgLoaded: true })
    },

    onTap() {
      this.triggerEvent('tap', { photo: this.properties.photo })
    },

    onLike(e) {
      e.stopPropagation()
      this.triggerEvent('like', { photo: this.properties.photo })
    },

    onComment(e) {
      e.stopPropagation()
      this.triggerEvent('comment', { photo: this.properties.photo })
    }
  }
})

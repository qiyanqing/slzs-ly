// pages/detail/detail.js
Page({
  data: {
    giftInfo: {},
    recipient: null
  },

  onLoad(options) {
    if (options.id) {
      this.loadGiftDetail(options.id);
    } else if (options.giftData) {
      // 从推荐页跳转过来，直接使用传递的数据
      const giftData = JSON.parse(decodeURIComponent(options.giftData));
      this.setData({ giftInfo: giftData });

      if (options.recipientData) {
        const recipientData = JSON.parse(decodeURIComponent(options.recipientData));
        this.setData({ recipient: recipientData });
      }
    }
  },

  // 加载商品详情（从数据库或缓存）
  loadGiftDetail(id) {
    // 从缓存获取
    const giftInfo = wx.getStorageSync(`gift_${id}`);
    if (giftInfo) {
      this.setData({ giftInfo });

      // 如果有送给人，加载人物信息
      if (giftInfo.personId) {
        this.loadRecipient(giftInfo.personId);
      }
    }
  },

  // 加载送礼对象
  loadRecipient(personId) {
    wx.cloud.callFunction({
      name: 'people',
      data: { action: 'get', id: personId }
    }).then(res => {
      this.setData({ recipient: res.result.data });
    }).catch(err => {
      console.error('加载人物信息失败', err);
    });
  },

  // 分享
  onShare() {
    const { giftInfo, recipient } = this.data;

    wx.showShareMenu({
      withShareTicket: true
    });

    wx.showToast({
      title: '已分享',
      icon: 'success'
    });
  },

  // 购买
  onBuy() {
    const { giftInfo } = this.data;

    if (!giftInfo.buy_url) {
      wx.showToast({ title: '购买链接无效', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '即将跳转',
      content: `即将跳转到${giftInfo.platform}购买商品`,
      success: (res) => {
        if (res.confirm) {
          // 跳转到网页
          wx.navigateTo({
            url: `/pages/webview/webview?url=${encodeURIComponent(giftInfo.buy_url)}`
          });
        }
      }
    });
  },

  // 分享给朋友
  onShareAppMessage() {
    const { giftInfo } = this.data;
    return {
      title: `发现了一份不错的心意：${giftInfo.name}`,
      path: '/pages/index/index',
      imageUrl: giftInfo.image_url
    };
  }
})

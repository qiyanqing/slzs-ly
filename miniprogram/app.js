// app.js
App({
  globalData: {
    userInfo: null,
    openid: null,
    hasLogin: false,
    // 推荐页待处理参数（首页→推荐页跳转时使用）
    pendingRecommendParams: null
  },

  onLaunch() {
    // 初始化云开发
    wx.cloud.init({
      env: 'cloud1-8gu8ciol755aa7bb', // 请替换为你的云环境ID
      traceUser: true
    });

    // 检查登录状态
    this.checkLogin();
  },

  // 检查登录状态
  checkLogin() {
    const openid = wx.getStorageSync('openid');
    if (openid) {
      this.globalData.openid = openid;
      this.globalData.hasLogin = true;
      this.getUserInfo();
    }
  },

  // 获取用户信息
  getUserInfo() {
    const that = this;
    wx.cloud.callFunction({
      name: 'login',
      data: {}
    }).then(res => {
      console.log('获取用户信息成功', res);
      if (res.result.data) {
        that.globalData.userInfo = res.result.data;
        wx.setStorageSync('userInfo', res.result.data);
      }
    }).catch(err => {
      console.error('获取用户信息失败', err);
    });
  }
})

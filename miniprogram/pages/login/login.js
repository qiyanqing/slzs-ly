// pages/login/login.js
const app = getApp();

Page({
  data: {
    loading: false,
    loginDesc: ''
  },

  onLoad() {
    // 随机选择描述文案
    var descList = [
      '好的礼物，是没说出口的话',
      '以物传情，以心达意',
      '每一份用心，都值得被看见',
      '用一份礼物，说一句心里话',
      '重要的不是礼物，是你在意的心',
      '礼轻情意重，选对更重要',
      '让每一次赠予，都恰如其分',
      '礼物是看得见的心意',
      '以礼之名，传递真情',
      '好的礼物会替你说出心里话'
    ];
    this.setData({
      loginDesc: descList[Math.floor(Math.random() * descList.length)]
    });

    // 检查是否已登录
    if (app.globalData.hasLogin) {
      this.redirectToHome();
    }
  },

  // 获取用户信息
  onGetUserInfo(e) {
    if (e.detail.userInfo) {
      this.login(e.detail.userInfo);
    } else {
      wx.showToast({
        title: '授权失败',
        icon: 'none'
      });
    }
  },

  // 登录
  async login(userInfo) {
    this.setData({ loading: true });

    try {
      // 获取openid
      const res = await wx.cloud.callFunction({
        name: 'login',
        data: {
          userInfo: userInfo
        }
      });

      if (res.result.success) {
        // 保存用户信息
        app.globalData.userInfo = res.result.data;
        app.globalData.openid = res.result.data.openid;
        app.globalData.hasLogin = true;

        wx.setStorageSync('openid', res.result.data.openid);
        wx.setStorageSync('userInfo', res.result.data);

        wx.showToast({
          title: '登录成功',
          icon: 'success'
        });

        // 跳转首页
        setTimeout(() => {
          this.redirectToHome();
        }, 1000);
      } else {
        throw new Error(res.result.message || '登录失败');
      }
    } catch (err) {
      console.error('登录失败', err);
      wx.showToast({
        title: err.message || '登录失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 跳转首页
  redirectToHome() {
    wx.switchTab({
      url: '/pages/index/index'
    });
  }
})

// pages/index/index.js
const app = getApp();

Page({
  data: {
    upcomingDays: [],
    userDates: [],
    suggestion: null,
    // 日历设置
    showLunar: false,
    showHoliday: false,
    currentUpcoming: 0,
    // 底部弹出菜单相关
    showActionSheet: false,
    actionSheetTitle: '',
    actionDateInfo: null,
    actionSheetActions: [],
    // 头部用户信息
    greeting: '',
    todayDate: '',
    userInfo: {}
  },

  onLoad(options) {
    // 读取用户保存的日历偏好设置
    const showLunar = wx.getStorageSync('showLunar') || false;
    const showHoliday = wx.getStorageSync('showHoliday') || false;

    // 计算问候语
    const hour = new Date().getHours();
    let greeting;
    if (hour >= 0 && hour < 6) greeting = '夜深了，早点休息';
    else if (hour < 12) greeting = '早安，新的一天';
    else if (hour < 14) greeting = '午安，记得休息';
    else if (hour < 18) greeting = '下午好';
    else greeting = '晚安，今天辛苦了';

    // 格式化今日日期
    const now = new Date();
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    const todayDate = `${now.getMonth() + 1}月${now.getDate()}日 · 周${weekDays[now.getDay()]}`;

    this.setData({
      showLunar,
      showHoliday,
      greeting,
      todayDate
    });

    this.loadUpcomingDays();
    this.generateSuggestion();
  },

  onShow() {
    const app = getApp();
    this.setData({
      userInfo: app.globalData.userInfo || {}
    });
    this.loadUpcomingDays();
  },

  /**
   * 加载即将到来的日子
   */
  loadUpcomingDays() {
    // 并行请求：即将到来的日子（用于卡片）+ 所有日期（用于日历标记）
    const upcomingPromise = wx.cloud.callFunction({
      name: 'dates',
      data: { action: 'upcoming', days: 365 }
    });

    const allDatesPromise = wx.cloud.callFunction({
      name: 'dates',
      data: { action: 'list' }
    });

    Promise.all([upcomingPromise, allDatesPromise]).then(results => {
      const upcomingDays = results[0].result.data || [];
      const userDates = results[1].result.data || [];

      // 处理即将到来的日子数据（取最近3个）
      const processedUpcomingDays = upcomingDays.slice(0, 3).map(item => {
        return {
          id: item._id,
          marker: item.marker || (item.date_type === '生日' ? '🎂' : '❤️'),
          personName: item.personName || '未知',
          personAvatar: item.personAvatar || '',
          dateType: item.date_type,
          dateStr: item.dateStr,
          daysLeft: item.daysLeft,
          personId: item.personId
        };
      });

      this.setData({
        upcomingDays: processedUpcomingDays,
        userDates: userDates
      });

      // 更新智能建议
      this.generateSuggestion();
    }).catch(err => {
      console.error('加载即将到来的日子失败', err);
    });
  },

  /**
   * 生成智能建议
   */
  generateSuggestion() {
    const upcomingDays = this.data.upcomingDays;

    if (upcomingDays.length === 0) {
      this.setData({
        suggestion: {
          text: '记下小牵挂，记录那些值得纪念的小期待吧！',
          actionText: '立即开始',
          type: 'add_person'
        }
      });
      return;
    }

    // 找到最近的一个日子
    const nearest = upcomingDays[0];

    if (nearest.daysLeft <= 7) {
      this.setData({
        suggestion: {
          text: `${nearest.personName}的${nearest.dateType}只剩${nearest.daysLeft}天了，还没有准备心意吗？`,
          actionText: '挑选心意',
          type: 'recommend',
          data: nearest
        }
      });
    } else {
      this.setData({
        suggestion: {
          text: `${nearest.personName}的${nearest.dateType}还有${nearest.daysLeft}天，提前准备总是不会错的`,
          actionText: '发现心意',
          type: 'recommend',
          data: nearest
        }
      });
    }
  },

  /**
   * 点击日期（来自周视图日历组件）
   */
  onDateClick(e) {
    const { date, eventdata } = e.detail;

    if (eventdata) {
      // 从日期对象构建日期字符串
      const dateStr = date ? `${date.month}月${date.day}日` : '';
      let daysLeft = 0;
      if (date && date.year) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const target = new Date(date.year, date.month - 1, date.day);
        target.setHours(0, 0, 0, 0);
        daysLeft = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
      }

      this.showDateActionSheet({
        dateStr: dateStr,
        marker: eventdata.date_type === '生日' ? '🎂' : '❤️',
        personName: eventdata.personName || eventdata.person_name || '未知',
        dateType: eventdata.date_type,
        daysLeft: daysLeft,
        personId: eventdata.person_id || eventdata.personId
      });
    } else {
      const dateStr = date ? `${date.month}月${date.day}日` : '';
      this.showAddDateActionSheet(dateStr);
    }
  },

  /**
   * 显示日期操作菜单（有标记的日期）
   */
  showDateActionSheet(info) {
    this.setData({
      showActionSheet: true,
      actionSheetTitle: info.dateStr,
      actionDateInfo: {
        marker: info.marker,
        dateStr: info.dateStr,
        personName: info.personName || '未知',
        dateType: info.dateType,
        daysLeft: info.daysLeft,
        personId: info.personId
      },
      actionSheetActions: [
        { name: '挑选心意', action: 'recommend' },
        { name: '编辑信息', action: 'edit' }
      ]
    });
  },

  /**
   * 显示添加日期菜单（空白日期）
   */
  showAddDateActionSheet(dateStr) {
    this.setData({
      showActionSheet: true,
      actionSheetTitle: dateStr,
      actionDateInfo: {
        dateStr: dateStr
      },
      actionSheetActions: [
        { name: '添加提醒', action: 'add_date' },
        { name: '随意逛逛', action: 'browse' }
      ]
    });
  },

  /**
   * 点击操作菜单
   */
  onActionSheetAction(e) {
    const { action } = e.detail;
    const dateInfo = this.data.actionDateInfo;

    this.onCloseActionSheet();

    switch (action) {
      case 'recommend':
        // 推荐页是TabBar页面，不能用navigateTo，通过全局变量传参
        getApp().globalData.pendingRecommendParams = {
          personId: dateInfo.personId,
          dateType: dateInfo.dateType
        };
        wx.switchTab({ url: '/pages/recommend/recommend' });
        break;

      case 'edit':
        wx.navigateTo({
          url: `/pages/person-edit/person-edit?id=${dateInfo.personId}`
        });
        break;

      case 'add_date':
        // 跳转到添加日期页
        wx.navigateTo({
          url: `/pages/person-edit/person-edit?mode=add_date&date=${dateInfo.dateStr}`
        });
        break;

      case 'browse':
        // 跳转到推荐页
        wx.navigateTo({
          url: '/pages/recommend/recommend'
        });
        break;
    }
  },

  /**
   * 关闭操作菜单
   */
  onCloseActionSheet() {
    this.setData({
      showActionSheet: false,
      actionSheetTitle: '',
      actionDateInfo: null,
      actionSheetActions: []
    });
  },

  /**
   * 点击即将到来的日子
   */
  /**
   * 轮播切换
   */
  onUpcomingSwiperChange(e) {
    this.setData({ currentUpcoming: e.detail.current });
  },

  onUpcomingDayClick(e) {
    const item = e.currentTarget.dataset.item;
    this.showDateActionSheet({
      dateStr: item.dateStr,
      marker: item.marker,
      personName: item.personName,
      dateType: item.dateType,
      daysLeft: item.daysLeft,
      personId: item.personId
    });
  },

  /**
   * 点击智能建议
   */
  onSuggestionClick() {
    const suggestion = this.data.suggestion;

    if (suggestion.type === 'add_person') {
      wx.navigateTo({
        url: '/pages/person-edit/person-edit'
      });
    } else if (suggestion.type === 'recommend') {
      // 推荐页是TabBar页面，通过全局变量传参
      const data = suggestion.data;
      getApp().globalData.pendingRecommendParams = {
        personId: data.personId,
        dateType: data.dateType
      };
      wx.switchTab({ url: '/pages/recommend/recommend' });
    }
  },

  /**
   * 查看全部即将到来的日子
   */
  onViewAllUpcoming() {
    // 可以跳转到一个专门的页面查看所有即将到来的日子
    console.log('查看全部即将到来的日子');
  },

  /**
   * 切换农历显示
   */
  onToggleLunar() {
    this.setData({
      showLunar: !this.data.showLunar
    });

    // 保存用户偏好到本地存储
    wx.setStorageSync('showLunar', this.data.showLunar);
  },

  /**
   * 切换节假日显示
   */
  onToggleHoliday() {
    this.setData({
      showHoliday: !this.data.showHoliday
    });

    // 保存用户偏好到本地存储
    wx.setStorageSync('showHoliday', this.data.showHoliday);
  }
})

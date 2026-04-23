// pages/people/people.js
Page({
  data: {
    peopleList: [],
    loading: true,
    emptyText: ''
  },

  onLoad() {
    // 随机空状态文案
    var emptyTexts = [
      '还没有记住那个特别的人',
      '那些在乎的人，值得被记住',
      '停下来，想想谁对你很重要',
      '每段珍贵关系，都值得用心经营',
      '添加你在乎的人，开启心意之旅',
      '把重要的人记在这里，从此不遗忘',
      '第一个值得记住的人是谁呢？',
      '名单还是空的，来添加第一个吧',
      '你在乎的人，不该被遗忘',
      '值得记住的人，从第一个开始'
    ];
    this.setData({
      emptyText: emptyTexts[Math.floor(Math.random() * emptyTexts.length)]
    });
    this.loadPeopleList();
  },

  onShow() {
    this.loadPeopleList();
  },

  // 加载人物列表
  loadPeopleList() {
    this.setData({ loading: true });

    // 并行请求：人物列表 + 所有日期
    const peoplePromise = wx.cloud.callFunction({
      name: 'people',
      data: { action: 'list' }
    });

    const datesPromise = wx.cloud.callFunction({
      name: 'dates',
      data: { action: 'list' }
    });

    Promise.all([peoplePromise, datesPromise]).then(results => {
      const peopleList = results[0].result.data || [];
      const allDates = results[1].result.data || [];

      // 按 person_id 分组统计日期数量
      const dateCountMap = {};
      allDates.forEach(function(date) {
        var pid = date.person_id;
        dateCountMap[pid] = (dateCountMap[pid] || 0) + 1;
      });

      // 给每个人物附加日期数量
      var list = peopleList.map(function(person) {
        return Object.assign({}, person, {
          dateCount: dateCountMap[person._id] || 0
        });
      });

      this.setData({
        peopleList: list,
        loading: false
      });
    }).catch(err => {
      console.error('加载人物列表失败', err);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    });
  },

  // 点击人物
  onPersonClick(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/person-edit/person-edit?id=${id}`
    });
  },

  // 添加人物
  onAddPerson() {
    wx.navigateTo({
      url: '/pages/person-edit/person-edit'
    });
  }
})

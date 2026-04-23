// pages/recommend/recommend.js
// 智能引导推荐页 — 三轮标签引导 + AI品牌对比推荐

// 打印云函数日志到开发者工具 Console
function printLogs(res) {
  if (res.result && res.result._logs) {
    console.log('\n' + res.result._logs + '\n');
  }
}

// 根据生日字符串计算年龄
function calcAge(birthday) {
  if (!birthday) return '';
  var parts = birthday.split(/[-\/]/);
  if (parts.length < 3) return '';
  var birthYear = parseInt(parts[0], 10);
  var birthMonth = parseInt(parts[1], 10);
  var birthDay = parseInt(parts[2], 10);
  if (isNaN(birthYear) || isNaN(birthMonth) || isNaN(birthDay)) return '';
  var now = new Date();
  var age = now.getFullYear() - birthYear;
  if (now.getMonth() + 1 < birthMonth || (now.getMonth() + 1 === birthMonth && now.getDate() < birthDay)) {
    age--;
  }
  return age > 0 ? age : '';
}

Page({
  data: {
    // 引导区状态：'complete' | 'has_person' | 'empty'
    pageState: '',
    guideInfo: null,

    // 快捷预算选择
    quickBudgetIndex: 0,
    quickBudgetOptions: [
      { label: '100-500', min: 100, max: 500 },
      { label: '500-1000', min: 500, max: 1000 },
      { label: '1000-3000', min: 1000, max: 3000 },
      { label: '3000+', min: 3000, max: 10000 }
    ],
    quickKeywords: '',

    // 表单数据
    formData: {
      occasion: '',
      personId: '',
      budgetMin: 100,
      budgetMax: 500,
      keywords: ''
    },

    peopleOptions: [],
    allDates: [],
    selectedPerson: null,
    guidePersonDates: [],
    guideDateIndex: 0,

    // ===== 智能引导推荐状态 =====
    // recommendPhase: '' | 'loading' | 'round1' | 'round2' | 'round3' | 'generating' | 'results'
    recommendPhase: '',
    loadingText: '',

    // 第1轮：维度标签
    dimensions: [],
    selectedTags: {},       // { dimensionId: ['tag1', 'tag2'] }

    // 第2轮：深挖标签
    deepDimensions: [],
    deepSelectedTags: {},

    // 第3轮：总结
    summary: null,

    // 最终推荐结果
    categories: [],
    expandedCategory: -1,   // 展开的品类索引

    // 补充说明弹窗
    showCustomTagModal: false,
    customTagDimId: '',
    customTagText: ''
  },

  onLoad: function(options) {
    this.loadPageData('', '');
  },

  onShow: function() {
    var params = getApp().globalData.pendingRecommendParams;
    if (params) {
      getApp().globalData.pendingRecommendParams = null;
      this.setData({
        recommendPhase: '',
        categories: [],
        dimensions: [],
        selectedTags: {},
        deepDimensions: [],
        deepSelectedTags: {},
        summary: null,
        expandedCategory: -1
      });
      this.loadPageData(params.personId || '', params.dateType || '');
    }
  },

  // ==================== 数据加载 ====================

  loadPageData: function(personId, dateType) {
    var that = this;
    Promise.all([
      wx.cloud.callFunction({ name: 'people', data: { action: 'list' } }),
      wx.cloud.callFunction({ name: 'dates', data: { action: 'upcoming', days: 365 } }),
      wx.cloud.callFunction({ name: 'dates', data: { action: 'list' } })
    ]).then(function(results) {
      var people = results[0].result.data || [];
      var upcomingDays = results[1].result.data || [];
      var allDates = results[2].result.data || [];

      that.setData({ peopleOptions: people, allDates: allDates });
      that.determinePageState(personId, dateType, people, upcomingDays);
    }).catch(function(err) {
      console.error('加载数据失败', err);
      that.setData({ pageState: 'empty' });
    });
  },

  determinePageState: function(personId, dateType, people, upcomingDays) {
    // 优先使用指定的personId
    if (personId) {
      var person = people.find(function(p) { return p._id === personId; });
      if (person) {
        var personDates = upcomingDays.filter(function(d) { return d.personId === personId; });
        if (personDates.length > 0) {
          var nearest = personDates[0];
          this.setData({
            pageState: 'complete',
            guideInfo: {
              person: person,
              dateType: nearest.date_type || dateType || '小期待',
              dateStr: nearest.dateStr || '',
              daysLeft: nearest.daysLeft,
              personId: personId
            },
            guidePersonDates: personDates,
            guideDateIndex: 0,
            selectedPerson: person,
            'formData.personId': personId,
            'formData.occasion': dateType || nearest.date_type || ''
          });
          return;
        }
        this.setData({
          pageState: 'has_person',
          guideInfo: { person: person, personId: personId },
          selectedPerson: person,
          'formData.personId': personId,
          'formData.occasion': dateType || ''
        });
        return;
      }
    }

    // 默认取最近的日期
    if (upcomingDays.length > 0) {
      var nearest = upcomingDays[0];
      var person = people.find(function(p) { return p._id === nearest.personId; });
      if (person) {
        var personDates = upcomingDays.filter(function(d) { return d.personId === nearest.personId; });
        this.setData({
          pageState: 'complete',
          guideInfo: {
            person: person,
            dateType: nearest.date_type || '小期待',
            dateStr: nearest.dateStr || '',
            daysLeft: nearest.daysLeft,
            personId: nearest.personId
          },
          guidePersonDates: personDates,
          guideDateIndex: 0,
          selectedPerson: person,
          'formData.personId': nearest.personId,
          'formData.occasion': nearest.date_type || ''
        });
        return;
      }
    }

    if (people.length > 0) {
      var firstPerson = people[0];
      this.setData({
        pageState: 'has_person',
        guideInfo: { person: firstPerson, personId: firstPerson._id },
        selectedPerson: firstPerson,
        'formData.personId': firstPerson._id
      });
      return;
    }

    this.setData({ pageState: 'empty' });
  },

  // ==================== 引导区交互 ====================

  onGuidePersonChange: function(e) {
    var index = e.detail.value;
    var person = this.data.peopleOptions[index];
    if (!person) return;

    var personDates = this.data.allDates.filter(function(d) { return d.person_id === person._id; });

    this.setData({
      selectedPerson: person,
      'formData.personId': person._id,
      guidePersonDates: personDates,
      guideDateIndex: 0
    });

    if (personDates.length > 0) {
      var firstDate = personDates[0];
      this.setData({
        guideInfo: Object.assign({}, this.data.guideInfo, {
          person: person,
          personId: person._id,
          dateType: firstDate.date_type || '小期待',
          dateStr: firstDate.dateStr || '',
          daysLeft: firstDate.daysLeft || 0
        }),
        'formData.occasion': firstDate.date_type || ''
      });
    } else {
      this.setData({
        pageState: 'has_person',
        guideInfo: { person: person, personId: person._id }
      });
    }
  },

  onGuideDateChange: function(e) {
    var index = e.detail.value;
    var dateList = this.data.guidePersonDates;
    if (!dateList || !dateList[index]) return;

    var date = dateList[index];
    this.setData({
      guideDateIndex: index,
      guideInfo: Object.assign({}, this.data.guideInfo, {
        dateType: date.date_type || '小期待',
        dateStr: date.dateStr || '',
        daysLeft: date.daysLeft || 0
      }),
      'formData.occasion': date.date_type || ''
    });
  },

  onQuickBudgetSelect: function(e) {
    var index = e.currentTarget.dataset.index;
    var budget = this.data.quickBudgetOptions[index];
    this.setData({
      quickBudgetIndex: index,
      'formData.budgetMin': budget.min,
      'formData.budgetMax': budget.max
    });
  },

  onQuickKeywordsInput: function(e) {
    this.setData({ quickKeywords: e.detail.value, 'formData.keywords': e.detail.value });
  },

  // ==================== 开始智能引导推荐 ====================

  onQuickRecommend: function() {
    var guideInfo = this.data.guideInfo;
    var budget = this.data.quickBudgetOptions[this.data.quickBudgetIndex];
    var occasion = this.data.formData.occasion;

    if (!occasion) {
      occasion = guideInfo.dateType || '随意惊喜';
      this.setData({ 'formData.occasion': occasion });
    }

    this.setData({
      'formData.budgetMin': budget.min,
      'formData.budgetMax': budget.max,
      'formData.keywords': this.data.quickKeywords
    });

    this.fetchDimensions();
  },

  // ==================== 第1轮：获取维度标签 ====================

  fetchDimensions: function() {
    var formData = this.data.formData;
    var selectedPerson = this.data.selectedPerson;
    var that = this;

    that.setData({
      recommendPhase: 'loading',
      loadingText: '正在分析TA的信息...',
      selectedTags: {},
      deepSelectedTags: {},
      summary: null,
      categories: [],
      expandedCategory: -1
    });

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'analyzeAndSuggest',
        occasion: formData.occasion,
        budgetMin: formData.budgetMin,
        budgetMax: formData.budgetMax,
        personInfo: selectedPerson ? buildPersonInfo(selectedPerson) : null
      }
    }).then(function(res) {
      printLogs(res);
      var dimensions = (res.result && res.result.data) || [];
      if (dimensions.length === 0) {
        // 没有维度需要补充，直接跳到生成推荐
        that.setData({ selectedTags: {}, deepSelectedTags: {} });
        that.generateFinalRecommendations();
        return;
      }
      that.setData({
        recommendPhase: 'round1',
        dimensions: dimensions
      });
    }).catch(function(err) {
      console.error('获取维度失败', err);
      wx.showToast({ title: '分析失败，请重试', icon: 'none' });
      that.setData({ recommendPhase: '' });
    });
  },

  // 第1轮：选择标签
  onTagSelect: function(e) {
    var dimId = e.currentTarget.dataset.dimId;
    var tag = e.currentTarget.dataset.tag;
    var selected = this.data.selectedTags[dimId] || [];

    if (tag === '不需要' || tag === '不在意') {
      selected = [tag];
    } else {
      // 移除"不需要"类标签
      selected = selected.filter(function(t) { return t !== '不需要' && t !== '不在意'; });
      var idx = selected.indexOf(tag);
      if (idx >= 0) {
        selected.splice(idx, 1);
      } else {
        selected.push(tag);
      }
    }

    var update = {};
    update['selectedTags.' + dimId] = selected;
    this.setData(update);
  },

  // 第1轮完成 → 进入第2轮
  onRound1Next: function() {
    var selectedTags = this.data.selectedTags;
    var hasAny = Object.keys(selectedTags).some(function(k) { return selectedTags[k].length > 0; });

    if (!hasAny) {
      // 没有选任何标签，直接跳到生成推荐
      this.setData({ selectedTags: {} });
      this.generateFinalRecommendations();
      return;
    }

    this.fetchDeepDive();
  },

  // ==================== 第2轮：深挖 ====================

  fetchDeepDive: function() {
    var formData = this.data.formData;
    var selectedPerson = this.data.selectedPerson;
    var that = this;

    that.setData({
      recommendPhase: 'loading',
      loadingText: '根据你的选择深入分析...',
      deepSelectedTags: {}
    });

    // 收集第1轮所有选中的标签
    var allSelected = [];
    var selectedTags = this.data.selectedTags;
    Object.keys(selectedTags).forEach(function(dimId) {
      allSelected = allSelected.concat(selectedTags[dimId]);
    });

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'deepDive',
        occasion: formData.occasion,
        budgetMin: formData.budgetMin,
        budgetMax: formData.budgetMax,
        personInfo: selectedPerson ? buildPersonInfo(selectedPerson) : null,
        selectedTags: allSelected
      }
    }).then(function(res) {
      printLogs(res);
      var dimensions = (res.result && res.result.data) || [];
      if (dimensions.length === 0) {
        // 没有深挖维度，直接跳到总结
        that.fetchSummary();
        return;
      }
      that.setData({
        recommendPhase: 'round2',
        deepDimensions: dimensions
      });
    }).catch(function(err) {
      console.error('深挖失败', err);
      // 降级：直接跳到总结
      that.fetchSummary();
    });
  },

  // 第2轮：选择深挖标签
  onDeepTagSelect: function(e) {
    var dimId = e.currentTarget.dataset.dimId;
    var tag = e.currentTarget.dataset.tag;
    var selected = this.data.deepSelectedTags[dimId] || [];

    if (tag === '不需要' || tag === '不在意') {
      selected = [tag];
    } else {
      selected = selected.filter(function(t) { return t !== '不需要' && t !== '不在意'; });
      var idx = selected.indexOf(tag);
      if (idx >= 0) {
        selected.splice(idx, 1);
      } else {
        selected.push(tag);
      }
    }

    var update = {};
    update['deepSelectedTags.' + dimId] = selected;
    this.setData(update);
  },

  // 第2轮完成 → 进入第3轮总结
  onRound2Next: function() {
    this.fetchSummary();
  },

  // ==================== 第3轮：总结审核 ====================

  fetchSummary: function() {
    var formData = this.data.formData;
    var selectedPerson = this.data.selectedPerson;
    var that = this;

    that.setData({
      recommendPhase: 'loading',
      loadingText: '正在总结送礼画像...'
    });

    var allSelected = getAllSelectedTags(this.data.selectedTags, this.data.deepSelectedTags);

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'summarizeKeywords',
        occasion: formData.occasion,
        budgetMin: formData.budgetMin,
        budgetMax: formData.budgetMax,
        personInfo: selectedPerson ? buildPersonInfo(selectedPerson) : null,
        allSelectedTags: allSelected
      }
    }).then(function(res) {
      printLogs(res);
      var summary = (res.result && res.result.data) || null;
      that.setData({
        recommendPhase: 'round3',
        summary: summary
      });
    }).catch(function(err) {
      console.error('总结失败', err);
      that.setData({
        recommendPhase: 'round3',
        summary: null
      });
    });
  },

  // 第3轮：确认推荐
  onRound3Confirm: function() {
    this.generateFinalRecommendations();
  },

  // 第3轮：修改补充 → 回到第1轮
  onRound3Back: function() {
    this.setData({ recommendPhase: 'round1' });
  },

  // ==================== 最终推荐 ====================

  generateFinalRecommendations: function() {
    var formData = this.data.formData;
    var selectedPerson = this.data.selectedPerson;
    var that = this;

    that.setData({
      recommendPhase: 'generating',
      loadingText: '正在精心挑选礼物...',
      categories: [],
      expandedCategory: -1
    });

    var allSelected = getAllSelectedTags(this.data.selectedTags, this.data.deepSelectedTags);

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'generateRecommendations',
        occasion: formData.occasion,
        budgetMin: formData.budgetMin,
        budgetMax: formData.budgetMax,
        personInfo: selectedPerson ? buildPersonInfo(selectedPerson) : null,
        personId: selectedPerson ? selectedPerson._id : '',
        allSelectedTags: allSelected,
        summary: that.data.summary ? JSON.stringify(that.data.summary) : ''
      }
    }).then(function(res) {
      printLogs(res);
      var categories = (res.result && res.result.data) || [];
      if (categories.length === 0) {
        wx.showToast({ title: '推荐生成失败，请重试', icon: 'none' });
        that.setData({ recommendPhase: 'round3' });
        return;
      }
      that.setData({
        recommendPhase: 'results',
        categories: categories
      });
    }).catch(function(err) {
      console.error('推荐失败', err);
      wx.showToast({ title: '推荐失败，请重试', icon: 'none' });
      that.setData({ recommendPhase: 'round3' });
    });
  },

  // ==================== 结果展示交互 ====================

  // 展开/收起品类卡片
  onCategoryToggle: function(e) {
    var index = e.currentTarget.dataset.index;
    this.setData({
      expandedCategory: this.data.expandedCategory === index ? -1 : index
    });
  },

  // 复制搜索关键词
  onCopyKeyword: function(e) {
    var keyword = e.currentTarget.dataset.keyword;
    wx.setClipboardData({
      data: keyword,
      success: function() {
        wx.showToast({ title: '已复制，去搜索吧', icon: 'none' });
      }
    });
  },

  // 复制京东搜索词
  onCopyForJD: function(e) {
    var keyword = e.currentTarget.dataset.keyword;
    wx.setClipboardData({
      data: keyword,
      success: function() {
        wx.showToast({ title: '已复制，打开京东搜索', icon: 'none' });
      }
    });
  },

  // 复制淘宝搜索词
  onCopyForTaobao: function(e) {
    var keyword = e.currentTarget.dataset.keyword;
    wx.setClipboardData({
      data: keyword,
      success: function() {
        wx.showToast({ title: '已复制，打开淘宝搜索', icon: 'none' });
      }
    });
  },

  // ==================== 导航 ====================

  onBackToGuide: function() {
    this.setData({
      recommendPhase: '',
      categories: [],
      dimensions: [],
      selectedTags: {},
      deepDimensions: [],
      deepSelectedTags: {},
      summary: null,
      expandedCategory: -1
    });
  },

  onBackToRound1: function() {
    this.setData({ recommendPhase: 'round1' });
  },

  onBackToRound2: function() {
    if (this.data.deepDimensions.length > 0) {
      this.setData({ recommendPhase: 'round2' });
    } else {
      this.setData({ recommendPhase: 'round1' });
    }
  },

  onGoAddDate: function() {
    var guideInfo = this.data.guideInfo;
    wx.navigateTo({ url: '/pages/person-edit/person-edit?id=' + guideInfo.personId });
  },

  onGoAddPerson: function() {
    wx.navigateTo({ url: '/pages/person-edit/person-edit' });
  },

  onGoCustomRecommend: function() {
    wx.navigateTo({ url: '/pages/recommend-custom/recommend-custom' });
  },

  // ==================== 自定义标签弹窗 ====================

  onShowCustomTag: function(e) {
    var dimId = e.currentTarget.dataset.dimId;
    this.setData({ showCustomTagModal: true, customTagDimId: dimId, customTagText: '' });
  },

  onCustomTagInput: function(e) {
    this.setData({ customTagText: e.detail.value });
  },

  onCustomTagConfirm: function() {
    var text = this.data.customTagText.trim();
    if (!text) {
      wx.showToast({ title: '请输入内容', icon: 'none' });
      return;
    }

    var dimId = this.data.customTagDimId;
    var phase = this.data.recommendPhase;
    var key = phase === 'round2' ? 'deepSelectedTags' : 'selectedTags';
    var selected = this.data[key][dimId] || [];

    // 移除"不需要"类
    selected = selected.filter(function(t) { return t !== '不需要' && t !== '不在意'; });
    selected.push(text);

    var update = {};
    update[key + '.' + dimId] = selected;
    this.setData(update);
    this.setData({ showCustomTagModal: false, customTagText: '' });
  },

  onCustomTagCancel: function() {
    this.setData({ showCustomTagModal: false, customTagText: '' });
  }
});

// ==================== 工具函数 ====================

function buildPersonInfo(person) {
  return {
    name: person.name,
    relationship: person.relationship,
    gender: person.gender,
    age: calcAge(person.birthday),
    birthday: person.birthday || '',
    tags_like: person.tags_like || [],
    tags_dislike: person.tags_dislike || [],
    hometown: person.hometown || ''
  };
}

function getAllSelectedTags(selectedTags, deepSelectedTags) {
  var all = [];
  Object.keys(selectedTags || {}).forEach(function(k) {
    all = all.concat(selectedTags[k] || []);
  });
  Object.keys(deepSelectedTags || {}).forEach(function(k) {
    all = all.concat(deepSelectedTags[k] || []);
  });
  return all;
}

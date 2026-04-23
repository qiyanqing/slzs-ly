// pages/recommend-custom/recommend-custom.js
// 专属定制推荐：填表 → 三轮引导 → AI品牌对比推荐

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

Page({
  data: {
    // 页面状态：form(填表) | loading | round1 | round2 | round3 | generating | results
    pageState: 'form',

    // ===== 人物选择 =====
    peopleOptions: [],
    selectedPerson: null,
    personDates: [],
    selectedDate: null,

    // 手动填写（未选人物时）
    manualRelationship: '',
    manualGender: '',
    relationshipOptions: ['恋人', '配偶', '父母', '子女', '朋友', '同事', '长辈', '自定义'],
    showCustomRelationship: false,
    customRelationship: '',
    genderOptions: ['男', '女'],

    // ===== 场景 =====
    occasionOptions: ['生日', '纪念日', '情人节', '七夕', '圣诞节', '父亲节', '母亲节', '教师节', '结婚', '乔迁', '毕业', '随意惊喜'],
    selectedOccasion: '',
    customOccasion: '',

    // ===== 预算 =====
    budgetOptions: [
      { label: '100-500', min: 100, max: 500 },
      { label: '500-1000', min: 500, max: 1000 },
      { label: '1000-3000', min: 1000, max: 3000 },
      { label: '3000+', min: 3000, max: 99999 },
      { label: '自定义', min: 0, max: 0 }
    ],
    selectedBudgetIndex: 1,
    showCustomBudget: false,
    customBudgetMin: '',
    customBudgetMax: '',

    // ===== 补充说明 =====
    keywords: '',

    // ===== 智能引导状态 =====
    loadingText: '',

    // 第1轮：维度标签
    dimensions: [],
    selectedTags: {},

    // 第2轮：深挖标签
    deepDimensions: [],
    deepSelectedTags: {},

    // 第3轮：总结
    summary: null,

    // 最终推荐结果
    categories: [],
    expandedCategory: -1,

    // 自定义标签弹窗
    showCustomTagModal: false,
    customTagDimId: '',
    customTagText: '',

    // 所有日期
    allDates: []
  },

  onLoad: function(options) {
    this.loadInitData(options);
  },

  loadInitData: function(options) {
    var that = this;
    Promise.all([
      wx.cloud.callFunction({ name: 'people', data: { action: 'list' } }),
      wx.cloud.callFunction({ name: 'dates', data: { action: 'list' } })
    ]).then(function(results) {
      var people = results[0].result.data || [];
      var allDates = results[1].result.data || [];

      that.setData({ peopleOptions: people, allDates: allDates });

      if (options && options.personId) {
        var person = people.find(function(p) { return p._id === options.personId; });
        if (person) {
          var personDates = allDates.filter(function(d) { return d.person_id === person._id; });
          var updateData = { selectedPerson: person, personDates: personDates };
          if (options.dateType) {
            var date = personDates.find(function(d) { return d.date_type === options.dateType; });
            if (date) {
              updateData.selectedDate = date;
              updateData.selectedOccasion = date.date_type;
            }
          }
          that.setData(updateData);
        }
      }
    }).catch(function(err) {
      console.error('加载数据失败', err);
    });
  },

  // ==================== 人物选择 ====================

  onPersonChange: function(e) {
    var index = e.detail.value;
    var person = this.data.peopleOptions[index];
    if (!person) return;

    var personDates = this.data.allDates.filter(function(d) { return d.person_id === person._id; });

    this.setData({
      selectedPerson: person,
      personDates: personDates,
      selectedDate: null,
      selectedOccasion: '',
      customOccasion: '',
      manualRelationship: '',
      manualGender: ''
    });
  },

  onClearPerson: function() {
    this.setData({
      selectedPerson: null,
      personDates: [],
      selectedDate: null,
      manualRelationship: '',
      manualGender: '',
      showCustomRelationship: false,
      customRelationship: ''
    });
  },

  onDateChange: function(e) {
    var index = e.detail.value;
    var dateList = this.data.personDates;
    if (!dateList || !dateList[index]) return;

    var date = dateList[index];
    this.setData({
      selectedDate: date,
      selectedOccasion: date.date_type,
      customOccasion: ''
    });
  },

  // ==================== 手动填写 ====================

  onRelationshipSelect: function(e) {
    var value = e.currentTarget.dataset.value;
    if (value === '自定义') {
      this.setData({ manualRelationship: '', showCustomRelationship: true, customRelationship: '' });
    } else {
      this.setData({ manualRelationship: value, showCustomRelationship: false, customRelationship: '' });
    }
  },

  onCustomRelationshipInput: function(e) {
    this.setData({ customRelationship: e.detail.value, manualRelationship: e.detail.value });
  },

  onGenderSelect: function(e) {
    this.setData({ manualGender: e.currentTarget.dataset.value });
  },

  // ==================== 场景 ====================

  onOccasionSelect: function(e) {
    this.setData({ selectedOccasion: e.currentTarget.dataset.occasion, customOccasion: '' });
  },

  onCustomOccasionInput: function(e) {
    this.setData({ customOccasion: e.detail.value, selectedOccasion: e.detail.value });
  },

  // ==================== 预算 ====================

  onBudgetSelect: function(e) {
    var index = e.currentTarget.dataset.index;
    var budget = this.data.budgetOptions[index];
    if (budget.label === '自定义') {
      this.setData({ selectedBudgetIndex: index, showCustomBudget: true });
    } else {
      this.setData({ selectedBudgetIndex: index, showCustomBudget: false, customBudgetMin: '', customBudgetMax: '' });
    }
  },

  onBudgetMinInput: function(e) {
    this.setData({ customBudgetMin: e.detail.value });
  },

  onBudgetMaxInput: function(e) {
    this.setData({ customBudgetMax: e.detail.value });
  },

  // ==================== 补充说明 ====================

  onKeywordInput: function(e) {
    this.setData({ keywords: e.detail.value });
  },

  // ==================== 工具方法 ====================

  getBudget: function() {
    var data = this.data;
    if (data.showCustomBudget) {
      return { min: Number(data.customBudgetMin) || 100, max: Number(data.customBudgetMax) || 500 };
    }
    var budget = data.budgetOptions[data.selectedBudgetIndex];
    return { min: budget.min, max: budget.max };
  },

  getPersonInfo: function() {
    var data = this.data;
    var person = data.selectedPerson;
    if (person) {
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
    return { relationship: data.manualRelationship, gender: data.manualGender };
  },

  validateForm: function() {
    var data = this.data;
    if (!data.selectedOccasion) {
      wx.showToast({ title: '请选择或输入缘由', icon: 'none' });
      return false;
    }
    if (!data.selectedPerson) {
      if (!data.manualRelationship) {
        wx.showToast({ title: '请选择羁绊', icon: 'none' });
        return false;
      }
      if (!data.manualGender) {
        wx.showToast({ title: '请选择TA是', icon: 'none' });
        return false;
      }
    }
    if (data.showCustomBudget) {
      var min = Number(data.customBudgetMin);
      var max = Number(data.customBudgetMax);
      if (!min || !max || min >= max) {
        wx.showToast({ title: '请输入有效的心意预算', icon: 'none' });
        return false;
      }
    }
    return true;
  },

  // ==================== 开始推荐 → 第1轮引导 ====================

  onRecommend: function() {
    if (!this.validateForm()) return;
    this.fetchDimensions();
  },

  fetchDimensions: function() {
    var budget = this.getBudget();
    var personInfo = this.getPersonInfo();
    var that = this;

    that.setData({
      pageState: 'loading',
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
        occasion: that.data.selectedOccasion,
        budgetMin: budget.min,
        budgetMax: budget.max,
        personInfo: personInfo
      }
    }).then(function(res) {
      printLogs(res);
      var dimensions = (res.result && res.result.data) || [];
      if (dimensions.length === 0) {
        that.setData({ selectedTags: {}, deepSelectedTags: {} });
        that.generateFinalRecommendations();
        return;
      }
      that.setData({ pageState: 'round1', dimensions: dimensions });
    }).catch(function(err) {
      console.error('获取维度失败', err);
      wx.showToast({ title: '分析失败，请重试', icon: 'none' });
      that.setData({ pageState: 'form' });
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
      selected = selected.filter(function(t) { return t !== '不需要' && t !== '不在意'; });
      var idx = selected.indexOf(tag);
      if (idx >= 0) { selected.splice(idx, 1); } else { selected.push(tag); }
    }

    var update = {};
    update['selectedTags.' + dimId] = selected;
    this.setData(update);
  },

  // 第1轮完成
  onRound1Next: function() {
    var selectedTags = this.data.selectedTags;
    var hasAny = Object.keys(selectedTags).some(function(k) { return selectedTags[k].length > 0; });
    if (!hasAny) {
      this.setData({ selectedTags: {} });
      this.generateFinalRecommendations();
      return;
    }
    this.fetchDeepDive();
  },

  // 跳过引导直接推荐
  onSkipToRecommend: function() {
    this.setData({ selectedTags: {}, deepSelectedTags: {} });
    this.generateFinalRecommendations();
  },

  // ==================== 第2轮：深挖 ====================

  fetchDeepDive: function() {
    var budget = this.getBudget();
    var personInfo = this.getPersonInfo();
    var that = this;

    that.setData({ pageState: 'loading', loadingText: '根据你的选择深入分析...', deepSelectedTags: {} });

    var allSelected = [];
    var selectedTags = this.data.selectedTags;
    Object.keys(selectedTags).forEach(function(dimId) {
      allSelected = allSelected.concat(selectedTags[dimId]);
    });

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'deepDive',
        occasion: that.data.selectedOccasion,
        budgetMin: budget.min,
        budgetMax: budget.max,
        personInfo: personInfo,
        selectedTags: allSelected
      }
    }).then(function(res) {
      printLogs(res);
      var dimensions = (res.result && res.result.data) || [];
      if (dimensions.length === 0) {
        that.fetchSummary();
        return;
      }
      that.setData({ pageState: 'round2', deepDimensions: dimensions });
    }).catch(function(err) {
      console.error('深挖失败', err);
      that.fetchSummary();
    });
  },

  onDeepTagSelect: function(e) {
    var dimId = e.currentTarget.dataset.dimId;
    var tag = e.currentTarget.dataset.tag;
    var selected = this.data.deepSelectedTags[dimId] || [];

    if (tag === '不需要' || tag === '不在意') {
      selected = [tag];
    } else {
      selected = selected.filter(function(t) { return t !== '不需要' && t !== '不在意'; });
      var idx = selected.indexOf(tag);
      if (idx >= 0) { selected.splice(idx, 1); } else { selected.push(tag); }
    }

    var update = {};
    update['deepSelectedTags.' + dimId] = selected;
    this.setData(update);
  },

  onRound2Next: function() {
    this.fetchSummary();
  },

  // ==================== 第3轮：总结 ====================

  fetchSummary: function() {
    var budget = this.getBudget();
    var personInfo = this.getPersonInfo();
    var that = this;

    that.setData({ pageState: 'loading', loadingText: '正在总结送礼画像...' });

    var allSelected = getAllSelectedTags(this.data.selectedTags, this.data.deepSelectedTags);

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'summarizeKeywords',
        occasion: that.data.selectedOccasion,
        budgetMin: budget.min,
        budgetMax: budget.max,
        personInfo: personInfo,
        allSelectedTags: allSelected
      }
    }).then(function(res) {
      printLogs(res);
      var summary = (res.result && res.result.data) || null;
      that.setData({ pageState: 'round3', summary: summary });
    }).catch(function(err) {
      console.error('总结失败', err);
      that.setData({ pageState: 'round3', summary: null });
    });
  },

  onRound3Confirm: function() {
    this.generateFinalRecommendations();
  },

  onRound3Back: function() {
    this.setData({ pageState: 'round1' });
  },

  // ==================== 最终推荐 ====================

  generateFinalRecommendations: function() {
    var budget = this.getBudget();
    var personInfo = this.getPersonInfo();
    var that = this;

    that.setData({
      pageState: 'generating',
      loadingText: '正在精心挑选礼物...',
      categories: [],
      expandedCategory: -1
    });

    var allSelected = getAllSelectedTags(this.data.selectedTags, this.data.deepSelectedTags);

    wx.cloud.callFunction({
      name: 'recommend',
      data: {
        action: 'generateRecommendations',
        occasion: that.data.selectedOccasion,
        budgetMin: budget.min,
        budgetMax: budget.max,
        personInfo: personInfo,
        personId: that.data.selectedPerson ? that.data.selectedPerson._id : '',
        allSelectedTags: allSelected,
        summary: that.data.summary ? JSON.stringify(that.data.summary) : ''
      }
    }).then(function(res) {
      printLogs(res);
      var categories = (res.result && res.result.data) || [];
      if (categories.length === 0) {
        wx.showToast({ title: '推荐生成失败，请重试', icon: 'none' });
        that.setData({ pageState: 'round3' });
        return;
      }
      that.setData({ pageState: 'results', categories: categories });
    }).catch(function(err) {
      console.error('推荐失败', err);
      wx.showToast({ title: '推荐失败，请重试', icon: 'none' });
      that.setData({ pageState: 'round3' });
    });
  },

  // ==================== 结果交互 ====================

  onCategoryToggle: function(e) {
    var index = e.currentTarget.dataset.index;
    this.setData({ expandedCategory: this.data.expandedCategory === index ? -1 : index });
  },

  onCopyKeyword: function(e) {
    var keyword = e.currentTarget.dataset.keyword;
    wx.setClipboardData({
      data: keyword,
      success: function() { wx.showToast({ title: '已复制，去搜索吧', icon: 'none' }); }
    });
  },

  onCopyForJD: function(e) {
    var keyword = e.currentTarget.dataset.keyword;
    wx.setClipboardData({
      data: keyword,
      success: function() { wx.showToast({ title: '已复制，打开京东搜索', icon: 'none' }); }
    });
  },

  onCopyForTaobao: function(e) {
    var keyword = e.currentTarget.dataset.keyword;
    wx.setClipboardData({
      data: keyword,
      success: function() { wx.showToast({ title: '已复制，打开淘宝搜索', icon: 'none' }); }
    });
  },

  // ==================== 导航 ====================

  onBackToForm: function() {
    this.setData({ pageState: 'form' });
  },

  onBackToRound1: function() {
    this.setData({ pageState: 'round1' });
  },

  onBackToRound2: function() {
    if (this.data.deepDimensions.length > 0) {
      this.setData({ pageState: 'round2' });
    } else {
      this.setData({ pageState: 'round1' });
    }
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
    if (!text) { wx.showToast({ title: '请输入内容', icon: 'none' }); return; }

    var dimId = this.data.customTagDimId;
    var phase = this.data.pageState;
    var key = phase === 'round2' ? 'deepSelectedTags' : 'selectedTags';
    var selected = this.data[key][dimId] || [];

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

// pages/person-edit/person-edit.js
Page({
  data: {
    personId: null,
    formData: {
      name: '',
      relationship: '',
      gender: '',
      avatar: '',
      tags_like: [],
      tags_dislike: []
    },

    dateList: [],

    // 基本信息
    relationshipTags: ['女朋友', '男朋友', '妻子', '丈夫', '父亲', '母亲', '孩子', '朋友', '闺蜜', '兄弟', '同事', '领导', '挚友', '室友', '同学', '老师'],
    customRelationship: '',
    genderOptions: [
      { label: '男', value: '男' },
      { label: '女', value: '女' }
    ],

    // 偏好标签
    searchKeyword: '',
    customLikeTag: '',
    customDislikeTag: '',
    activeLikeTags: {},
    activeDislikeTags: {},
    tagCategories: [
      {
        name: '生活',
        tags: ['美妆', '美食', '家居', '厨具', '收纳']
      },
      {
        name: '娱乐',
        tags: ['影视', '游戏', '追星', '音乐', '阅读']
      },
      {
        name: '运动',
        tags: ['跑步', '健身', '瑜伽', '游泳', '球类']
      },
      {
        name: '学习',
        tags: ['书籍', '文具', '课程', '语言', '技能']
      }
    ],
    allTags: ['美妆', '数码', '运动', '美食', '文艺', '宠物', '家居', '时尚', '简约', '浪漫', '创意', '高端', '影视', '游戏', '追星', '音乐', '阅读'],
    dislikeTagOptions: ['烟酒', '重口味', '过于甜腻', '生鲜', '刺激性食物', '廉价感', '过于花哨'],

    // 重要日期
    dateTypeOptions: ['生日', '纪念日', '节日'],
    reminderOptions: [
      { label: '30天', value: 30 },
      { label: '15天', value: 15 },
      { label: '7天', value: 7 },
      { label: '3天', value: 3 },
      { label: '1天', value: 1 },
      { label: '当天', value: 0 }
    ],

    // 日期弹窗
    showDateModal: false,
    showReminderModal: false,
    editingDateIndex: -1,
    customDateType: '',
    tempDate: {
      date_type: '',
      date_value: '',
      is_lunar: false,
      reminder_days: []
    }
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ personId: options.id });
      this.loadPersonDetail();
    }
  },

  /**
   * 加载人物详情
   */
  loadPersonDetail() {
    wx.showLoading({ title: '加载中...' });

    wx.cloud.callFunction({
      name: 'people',
      data: { action: 'get', id: this.data.personId }
    }).then(res => {
      const person = res.result.data;
      const isInTags = this.data.relationshipTags.includes(person.relationship);

      // 初始化标签选中状态
      const activeLikeTags = {};
      const activeDislikeTags = {};
      (person.tags_like || []).forEach(tag => {
        activeLikeTags[tag] = true;
      });
      (person.tags_dislike || []).forEach(tag => {
        activeDislikeTags[tag] = true;
      });

      this.setData({
        customRelationship: isInTags ? '' : person.relationship,
        activeLikeTags,
        activeDislikeTags,
        formData: {
          name: person.name,
          relationship: person.relationship,
          gender: person.gender,
          avatar: person.avatar || '',
          tags_like: person.tags_like || [],
          tags_dislike: person.tags_dislike || []
        }
      });

      // 加载日期列表
      return wx.cloud.callFunction({
        name: 'dates',
        data: { action: 'listByPerson', personId: this.data.personId }
      }).then(dateRes => {
        let dates = dateRes.result.data || [];

        // 如果人物有生日但日期列表中没有生日类型，自动补充
        if (person.birthday) {
          const hasBirthdayDate = dates.some(d => d.date_type === '生日');
          if (!hasBirthdayDate) {
            dates.unshift({
              date_type: '生日',
              date_value: person.birthday,
              is_lunar: person.birthday_type === 'lunar',
              title: '',
              reminder_days: [30, 7, 3, 1]
            });
          }
        }

        const dateList = dates.map(date => ({
          ...date,
          dateStr: this.formatDate(date.date_value)
        }));
        this.setData({ dateList });
      });
    }).catch(err => {
      console.error('加载详情失败', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    }).finally(() => {
      wx.hideLoading();
    });
  },

  /**
   * 保存提交
   */
  onComplete() {
    const { formData, dateList, personId } = this.data;

    if (!formData.name) {
      wx.showToast({ title: '请输入姓名', icon: 'none' });
      return;
    }
    if (!formData.relationship) {
      wx.showToast({ title: '请选择羁绊', icon: 'none' });
      return;
    }
    if (!formData.gender) {
      wx.showToast({ title: '请选择TA是', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });

    // 从日期列表中提取生日信息
    const birthdayDate = dateList.find(d => d.date_type === '生日');
    const birthday = birthdayDate ? birthdayDate.date_value : null;
    const birthdayType = birthdayDate ? (birthdayDate.is_lunar ? 'lunar' : 'solar') : 'solar';

    const action = personId ? 'update' : 'create';
    const data = {
      action,
      name: formData.name,
      relationship: formData.relationship,
      gender: formData.gender,
      birthday: birthday,
      birthday_type: birthdayType,
      avatar: formData.avatar || '',
      tags_like: formData.tags_like,
      tags_dislike: formData.tags_dislike,
      dates: dateList.map(d => ({
        date_type: d.date_type,
        date_value: d.date_value,
        is_lunar: d.is_lunar || false,
        title: d.title || '',
        reminder_days: d.reminder_days || [30, 7, 3, 1]
      })),
      id: personId
    };

    wx.cloud.callFunction({
      name: 'people',
      data
    }).then(() => {
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }).catch(err => {
      console.error('保存失败', err);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }).finally(() => {
      wx.hideLoading();
    });
  },

  // ==================== 基本信息 ====================

  onNameInput(e) {
    this.setData({ 'formData.name': e.detail.value });
  },

  /**
   * 点击关系标签
   */
  onRelationshipTagTap(e) {
    const relationship = e.currentTarget.dataset.relationship;
    this.setData({
      'formData.relationship': relationship,
      customRelationship: ''
    });
  },

  /**
   * 自定义关系输入
   */
  onCustomRelationshipInput(e) {
    const value = e.detail.value;
    this.setData({
      'formData.relationship': value,
      customRelationship: value
    });
  },

  /**
   * 确认自定义关系
   */
  onConfirmCustomRelationship() {
    const value = this.data.customRelationship.trim();
    if (value) {
      this.setData({ 'formData.relationship': value });
      wx.showToast({ title: '已设置', icon: 'success' });
    }
  },

  /**
   * 选择头像
   */
  onChooseAvatar() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFiles[0].tempFilePath;
        wx.navigateTo({
          url: `/pages/crop-image/crop-image?path=${encodeURIComponent(tempFilePath)}`
        });
      }
    });
  },

  /**
   * 上传头像到云存储
   */
  uploadAvatar(filePath) {
    wx.showLoading({ title: '上传中...' });

    const cloudPath = `avatars/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`;

    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: (res) => {
        this.setData({ 'formData.avatar': res.fileID });
        wx.showToast({ title: '上传成功', icon: 'success' });
      },
      fail: (err) => {
        console.error('上传失败', err);
        wx.showToast({ title: '上传失败', icon: 'none' });
      },
      complete: () => {
        wx.hideLoading();
      }
    });
  },

  onGenderChange(e) {
    this.setData({ 'formData.gender': e.detail.value });
  },

  // ==================== 偏好标签 ====================

  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
  },

  /**
   * 切换喜欢的标签
   */
  onLikeTagToggle(e) {
    const tag = e.currentTarget.dataset.tag;
    const tagsLike = [...this.data.formData.tags_like];
    const activeLikeTags = { ...this.data.activeLikeTags };
    const index = tagsLike.indexOf(tag);

    if (index > -1) {
      tagsLike.splice(index, 1);
      activeLikeTags[tag] = false;
    } else {
      tagsLike.push(tag);
      activeLikeTags[tag] = true;
    }

    this.setData({
      'formData.tags_like': tagsLike,
      activeLikeTags
    });
  },

  /**
   * 切换不喜欢的标签
   */
  onDislikeTagToggle(e) {
    const tag = e.currentTarget.dataset.tag;
    const tagsDislike = [...this.data.formData.tags_dislike];
    const activeDislikeTags = { ...this.data.activeDislikeTags };
    const index = tagsDislike.indexOf(tag);

    if (index > -1) {
      tagsDislike.splice(index, 1);
      activeDislikeTags[tag] = false;
    } else {
      tagsDislike.push(tag);
      activeDislikeTags[tag] = true;
    }

    this.setData({
      'formData.tags_dislike': tagsDislike,
      activeDislikeTags
    });
  },

  /**
   * 喜欢的标签输入
   */
  onCustomLikeInput(e) {
    this.setData({ customLikeTag: e.detail.value });
  },

  /**
   * 添加喜欢的自定义标签
   */
  onAddCustomLikeTag() {
    const tag = this.data.customLikeTag.trim();
    if (!tag) return;

    const tagsLike = [...this.data.formData.tags_like];
    const activeLikeTags = { ...this.data.activeLikeTags };

    if (!tagsLike.includes(tag)) {
      tagsLike.push(tag);
      activeLikeTags[tag] = true;
      this.setData({
        'formData.tags_like': tagsLike,
        activeLikeTags,
        customLikeTag: ''
      });
      wx.showToast({ title: '已添加', icon: 'success' });
    } else {
      wx.showToast({ title: '标签已存在', icon: 'none' });
    }
  },

  /**
   * 不喜欢的标签输入
   */
  onCustomDislikeInput(e) {
    this.setData({ customDislikeTag: e.detail.value });
  },

  /**
   * 添加不喜欢的自定义标签
   */
  onAddCustomDislikeTag() {
    const tag = this.data.customDislikeTag.trim();
    if (!tag) return;

    const tagsDislike = [...this.data.formData.tags_dislike];
    const activeDislikeTags = { ...this.data.activeDislikeTags };

    if (!tagsDislike.includes(tag)) {
      tagsDislike.push(tag);
      activeDislikeTags[tag] = true;
      this.setData({
        'formData.tags_dislike': tagsDislike,
        activeDislikeTags,
        customDislikeTag: ''
      });
      wx.showToast({ title: '已添加', icon: 'success' });
    } else {
      wx.showToast({ title: '标签已存在', icon: 'none' });
    }
  },

  // ==================== 重要日期 ====================

  onAddDate() {
    this.setData({
      showDateModal: true,
      editingDateIndex: -1,
      customDateType: '',
      tempDate: {
        date_type: '',
        date_value: '',
        is_lunar: false,
        reminder_days: [30, 7, 3, 1]
      }
    });
  },

  onEditDate(e) {
    const index = e.currentTarget.dataset.index;
    const date = this.data.dateList[index];
    const isInOptions = this.data.dateTypeOptions.includes(date.date_type);

    this.setData({
      showDateModal: true,
      editingDateIndex: index,
      customDateType: isInOptions ? '' : date.date_type,
      tempDate: {
        date_type: date.date_type,
        date_value: date.date_value,
        is_lunar: date.is_lunar || false,
        reminder_days: date.reminder_days || [30, 7, 3, 1]
      }
    });
  },

  onDeleteDate(e) {
    const index = e.currentTarget.dataset.index;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个日期吗？',
      success: (res) => {
        if (res.confirm) {
          const dateList = [...this.data.dateList];
          dateList.splice(index, 1);
          this.setData({ dateList });
        }
      }
    });
  },

  /**
   * 日期弹窗相关
   */
  onDateTypeTagTap(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({
      'tempDate.date_type': type,
      customDateType: ''
    });
  },

  onCustomDateTypeInput(e) {
    const value = e.detail.value;
    this.setData({
      'tempDate.date_type': value,
      customDateType: value
    });
  },

  onConfirmCustomDateType() {
    const value = this.data.customDateType.trim();
    if (value) {
      this.setData({ 'tempDate.date_type': value });
    }
  },

  onDateValueChange(e) {
    this.setData({ 'tempDate.date_value': e.detail.value });
  },

  /**
   * 切换农历/阳历
   */
  onDateLunarChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ 'tempDate.is_lunar': type === 'lunar' });
  },

  onShowReminderSettings() {
    this.setData({ showReminderModal: true });
  },

  onCloseDateModal() {
    this.setData({ showDateModal: false });
  },

  onConfirmDate() {
    const { tempDate, editingDateIndex, dateList } = this.data;

    if (!tempDate.date_type || !tempDate.date_value) {
      wx.showToast({ title: '请完整填写', icon: 'none' });
      return;
    }

    const newDate = {
      date_type: tempDate.date_type,
      date_value: tempDate.date_value,
      is_lunar: tempDate.is_lunar || false,
      title: '',
      reminder_days: tempDate.reminder_days || [30, 7, 3, 1],
      dateStr: this.formatDate(tempDate.date_value)
    };

    if (editingDateIndex >= 0) {
      dateList[editingDateIndex] = newDate;
    } else {
      dateList.push(newDate);
    }

    this.setData({ dateList, showDateModal: false });
  },

  /**
   * 提醒设置相关
   */
  onReminderChange(e) {
    const values = e.detail.value;
    const reminderDays = values.map(v => parseInt(v));
    this.setData({ 'tempDate.reminder_days': reminderDays });
  },

  onCloseReminderModal() {
    this.setData({ showReminderModal: false });
  },

  // ==================== 删除人物 ====================

  onDeletePerson() {
    wx.showModal({
      title: '确认删除',
      content: '删除后该人物的所有信息将丢失，相关的小期待将被删除，送礼记录将被保留。确定要删除吗？',
      confirmText: '确认删除',
      confirmColor: '#F5222D',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });

          wx.cloud.callFunction({
            name: 'people',
            data: { action: 'delete', id: this.data.personId }
          }).then(() => {
            wx.showToast({ title: '删除成功', icon: 'success' });
            setTimeout(() => {
              wx.navigateBack();
            }, 1500);
          }).catch(err => {
            console.error('删除失败', err);
            wx.showToast({ title: '删除失败', icon: 'none' });
          }).finally(() => {
            wx.hideLoading();
          });
        }
      }
    });
  },

  // ==================== 工具函数 ====================

  formatDate(dateStr) {
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
});

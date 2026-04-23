// components/action-sheet-popup/action-sheet-popup.js
Component({
  /**
   * 组件的属性列表
   */
  properties: {
    // 是否显示弹窗
    show: {
      type: Boolean,
      value: false
    },
    // 标题
    title: {
      type: String,
      value: ''
    },
    // 日期信息（有标记日期时显示）
    dateInfo: {
      type: Object,
      value: null
    },
    // 操作按钮列表
    actions: {
      type: Array,
      value: []
    }
  },

  /**
   * 组件的初始数据
   */
  data: {
    animationData: null
  },

  /**
   * 组件的方法列表
   */
  methods: {
    /**
     * 阻止冒泡
     */
    stopPropagation() {
      // 阻止点击内容区域关闭弹窗
    },

    /**
     * 点击操作按钮
     */
    onActionClick(e) {
      const { action } = e.currentTarget.dataset;
      this.triggerEvent('action', { action });
    },

    /**
     * 点击关闭按钮或遮罩层
     */
    onClose() {
      this.triggerEvent('close');
    }
  }
});

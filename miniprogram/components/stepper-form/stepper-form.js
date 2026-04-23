// components/stepper-form/stepper-form.js
Component({
  /**
   * 组件的属性列表
   */
  properties: {
    // 步骤配置
    steps: {
      type: Array,
      value: []
    },
    // 当前步骤索引
    current: {
      type: Number,
      value: 0
    },
    // 表单数据
    formData: {
      type: Object,
      value: {},
      observer: 'onFormDataChange'
    }
  },

  /**
   * 组件的初始数据
   */
  data: {
    currentStep: 0,
    localFormData: {}
  },

  /**
   * 组件生命周期
   */
  lifetimes: {
    attached() {
      this.setData({
        currentStep: this.properties.current,
        localFormData: { ...this.properties.formData }
      });
    }
  },

  /**
   * 组件的方法列表
   */
  methods: {
    /**
     * 监听表单数据变化
     */
    onFormDataChange(newData) {
      if (newData) {
        this.setData({
          localFormData: { ...newData }
        });
      }
    },

    /**
     * 更新表单数据
     */
    updateFormData(data) {
      this.setData({
        localFormData: {
          ...this.data.localFormData,
          ...data
        }
      });

      // 通知父组件
      this.triggerEvent('change', {
        formData: this.data.localFormData
      });
    },

    /**
     * 下一步
     */
    onNext() {
      const { currentStep, steps } = this.data;

      // 验证当前步骤
      if (!this.validateStep(currentStep)) {
        return;
      }

      if (currentStep < steps.length - 1) {
        this.setData({
          currentStep: currentStep + 1
        });

        this.triggerEvent('stepchange', {
          current: currentStep + 1
        });
      }
    },

    /**
     * 上一步
     */
    onPrev() {
      const { currentStep } = this.data;

      if (currentStep > 0) {
        this.setData({
          currentStep: currentStep - 1
        });

        this.triggerEvent('stepchange', {
          current: currentStep - 1
        });
      }
    },

    /**
     * 完成提交
     */
    onComplete() {
      const { currentStep, steps } = this.data;

      // 验证当前步骤
      if (!this.validateStep(currentStep)) {
        return;
      }

      this.triggerEvent('complete', {
        formData: this.data.localFormData
      });
    },

    /**
     * 验证当前步骤
     */
    validateStep(stepIndex) {
      const step = this.data.steps[stepIndex];

      if (!step || !step.validate) {
        return true;
      }

      const result = step.validate(this.data.localFormData);

      if (result !== true) {
        wx.showToast({
          title: result || '请填写完整信息',
          icon: 'none'
        });
        return false;
      }

      return true;
    }
  }
});

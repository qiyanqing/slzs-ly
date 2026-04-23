// components/week-calendar/week-calendar.js
const lunar = require('../../utils/lunar');
const holidays = require('../../utils/holidays');

Component({
  /**
   * 组件的属性列表
   */
  properties: {
    // 用户的重要日期列表
    userDates: {
      type: Array,
      value: []
    },
    // 是否显示农历
    showLunar: {
      type: Boolean,
      value: false
    },
    // 是否显示节假日
    showHoliday: {
      type: Boolean,
      value: false
    },
    // 是否显示节气
    showSolarTerm: {
      type: Boolean,
      value: false
    }
  },

  /**
   * 组件的初始数据
   */
  data: {
    weeks: [],              // 周数据列表
    currentYear: 0,         // 当前年份
    currentMonth: 0,        // 当前月份
    today: null,            // 今天的日期对象
    loading: false,         // 加载状态
    isCurrentMonth: true,   // 是否当前月
    weekDays: ['日', '一', '二', '三', '四', '五', '六']
  },

  /**
   * 组件生命周期
   */
  lifetimes: {
    attached() {
      this.initCalendar();
    }
  },

  /**
   * 监听属性变化
   */
  observers: {
    'userDates': function(newDates) {
      if (newDates && newDates.length > 0) {
        this.markUserDates();
      }
    },
    'showLunar, showHoliday': function() {
      // 当显示设置变化时，重新加载数据
      this.loadWeeks();
    }
  },

  /**
   * 组件的方法列表
   */
  methods: {
    /**
     * 初始化日历
     */
    initCalendar() {
      const now = new Date();
      this.setData({
        currentYear: now.getFullYear(),
        currentMonth: now.getMonth() + 1,
        today: now,
        isCurrentMonth: true
      });

      this.loadWeeks();
    },

    /**
     * 获取本周的周一
     */
    getThisWeekMonday() {
      const now = new Date();
      const dayOfWeek = now.getDay(); // 0-6, 0是周日
      const monday = new Date(now);
      monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      monday.setHours(0, 0, 0, 0);
      return monday;
    },

    /**
     * 判断是否是同一天
     */
    isSameDay(date1, date2) {
      return date1.getFullYear() === date2.getFullYear() &&
             date1.getMonth() === date2.getMonth() &&
             date1.getDate() === date2.getDate();
    },

    /**
     * 生成指定月份的周数据
     */
    generateMonthWeeks(year, month) {
      const weeks = [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // 月初第一天
      const firstDay = new Date(year, month - 1, 1);
      const firstDayOfWeek = firstDay.getDay();
      const startOffset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

      // 月末最后一天
      const lastDayNum = new Date(year, month, 0).getDate();

      let dayOffset = -startOffset;
      let done = false;

      while (!done) {
        const week = { dates: [] };

        for (let j = 0; j < 7; j++) {
          const date = new Date(year, month - 1, 1 + dayOffset);
          const dateStr = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

          let lunarText = '';
          if (this.properties.showLunar) {
            lunarText = lunar.formatLunar(date);
          }

          let holidayInfo = null;
          if (this.properties.showHoliday) {
            holidayInfo = holidays.getHoliday(date);
          }

          week.dates.push({
            date: date,
            dateStr: dateStr,
            day: date.getDate(),
            month: date.getMonth() + 1,
            year: date.getFullYear(),
            weekday: j,
            isToday: this.isSameDay(date, today),
            hasBirthday: false,
            hasAnniversary: false,
            eventData: null,
            lunarText: lunarText,
            holidayInfo: holidayInfo
          });

          dayOffset++;
        }

        weeks.push(week);

        if (1 + dayOffset > lastDayNum) {
          done = true;
        }
      }

      return weeks;
    },

    /**
     * 加载周数据
     */
    loadWeeks() {
      const { currentYear, currentMonth } = this.data;
      const weeks = this.generateMonthWeeks(currentYear, currentMonth);
      this.setData({ weeks });

      if (this.properties.userDates && this.properties.userDates.length > 0) {
        this.markUserDates();
      }
    },

    /**
     * 标记用户的日期
     */
    markUserDates() {
      const userDates = this.properties.userDates || [];
      const weeks = this.data.weeks;

      weeks.forEach(week => {
        week.dates.forEach(day => {
          userDates.forEach(userDate => {
            const dateValue = new Date(userDate.date_value);
            // 只比较月和日，因为生日/纪念日每年重复
            if (day.month === dateValue.getMonth() + 1 && day.day === dateValue.getDate()) {
              if (userDate.date_type === '生日') {
                day.hasBirthday = true;
              } else if (userDate.date_type === '纪念日') {
                day.hasAnniversary = true;
              }
              day.eventData = userDate;
            }
          });
        });
      });

      this.setData({ weeks });
    },

    /**
     * 上一个月
     */
    onPrevMonth() {
      let { currentYear, currentMonth } = this.data;
      currentMonth--;
      if (currentMonth < 1) {
        currentMonth = 12;
        currentYear--;
      }

      const now = new Date();
      const isCurrentMonth = currentYear === now.getFullYear() && currentMonth === now.getMonth() + 1;

      this.setData({ currentYear, currentMonth, isCurrentMonth });
      this.loadWeeks();
    },

    /**
     * 下一个月
     */
    onNextMonth() {
      let { currentYear, currentMonth } = this.data;
      currentMonth++;
      if (currentMonth > 12) {
        currentMonth = 1;
        currentYear++;
      }

      const now = new Date();
      const isCurrentMonth = currentYear === now.getFullYear() && currentMonth === now.getMonth() + 1;

      this.setData({ currentYear, currentMonth, isCurrentMonth });
      this.loadWeeks();
    },

    /**
     * 回到今天
     */
    onGoToday() {
      const now = new Date();
      this.setData({
        currentYear: now.getFullYear(),
        currentMonth: now.getMonth() + 1,
        isCurrentMonth: true
      });
      this.loadWeeks();
    },

    /**
     * 点击日期
     */
    onDateClick(e) {
      const { date, eventdata } = e.currentTarget.dataset;

      this.triggerEvent('dateclick', {
        date: date,
        eventData: eventdata
      });
    }
  }
});

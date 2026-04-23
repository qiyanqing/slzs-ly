/**
 * 中国法定节假日数据
 * 包含：2024-2030年
 */

const HOLIDAYS = {
  2024: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 2, days: [10, 11, 12, 13, 14, 15, 16, 17] },
    // 清明节
    { name: '清明节', month: 4, days: [4, 5, 6] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 6, days: [10] },
    // 中秋节
    { name: '中秋节', month: 9, days: [15, 16, 17] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7] }
  ],
  2025: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 1, days: [28, 29, 30, 31], extra: { start: 2, days: [1, 2, 3, 4] } },
    // 清明节
    { name: '清明节', month: 4, days: [4, 5, 6] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 5, days: [31], extra: { start: 6, days: [1, 2] } },
    // 中秋节（和国庆节连休）
    { name: '中秋节', month: 10, days: [6] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7, 8] }
  ],
  2026: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 2, days: [16, 17, 18, 19, 20, 21, 22, 23] },
    // 清明节
    { name: '清明节', month: 4, days: [5, 6, 7] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 6, days: [19, 20, 21] },
    // 中秋节
    { name: '中秋节', month: 9, days: [25, 26, 27] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7, 8] }
  ],
  2027: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 2, days: [6, 7, 8, 9, 10, 11, 12, 13] },
    // 清明节
    { name: '清明节', month: 4, days: [4, 5, 6] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 6, days: [9, 10, 11] },
    // 中秋节
    { name: '中秋节', month: 9, days: [15, 16, 17] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7] }
  ],
  2028: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 1, days: [26, 27, 28, 29, 30, 31], extra: { start: 2, days: [1, 2, 3, 4] } },
    // 清明节
    { name: '清明节', month: 4, days: [3, 4, 5] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 5, days: [27, 28, 29] },
    // 中秋节
    { name: '中秋节', month: 9, days: [22, 23, 24] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7, 8] }
  ],
  2029: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 2, days: [13, 14, 15, 16, 17, 18, 19, 20, 21] },
    // 清明节
    { name: '清明节', month: 4, days: [4, 5, 6] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 6, days: [17, 18, 19] },
    // 中秋节
    { name: '中秋节', month: 9, days: [11, 12, 13] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7] }
  ],
  2030: [
    // 元旦
    { name: '元旦', month: 1, days: [1] },
    // 春节
    { name: '春节', month: 2, days: [2, 3, 4, 5, 6, 7, 8, 9, 10] },
    // 清明节
    { name: '清明节', month: 4, days: [4, 5, 6] },
    // 劳动节
    { name: '劳动节', month: 5, days: [1, 2, 3, 4, 5] },
    // 端午节
    { name: '端午节', month: 6, days: [7, 8, 9] },
    // 中秋节
    { name: '中秋节', month: 9, days: [21, 22, 23] },
    // 国庆节
    { name: '国庆节', month: 10, days: [1, 2, 3, 4, 5, 6, 7] }
  ]
};

/**
 * 检查指定日期是否为节假日
 * @param {Date} date 日期对象
 * @returns {Object|null} 节假日信息或null
 */
function getHoliday(date) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const yearHolidays = HOLIDAYS[year];
  if (!yearHolidays) return null;

  for (const holiday of yearHolidays) {
    if (holiday.month === month && holiday.days.includes(day)) {
      return { name: holiday.name, isHoliday: true };
    }

    // 检查跨月假期
    if (holiday.extra && holiday.extra.start === month) {
      if (holiday.extra.days.includes(day)) {
        return { name: holiday.name, isHoliday: true };
      }
    }
  }

  return null;
}

/**
 * 检查指定日期是否为工作日（调休）
 */
function isWorkday(date) {
  // 这里可以添加调休工作日的数据
  // 目前简化处理：周六日为非工作日
  const day = date.getDay();
  return day !== 0 && day !== 6;
}

module.exports = {
  getHoliday,
  isWorkday
};

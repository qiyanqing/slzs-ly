// cloudfunctions/dates/index.js
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action } = event;

  try {
    switch (action) {
      case 'list':
        return await listDates(wxContext.OPENID);

      case 'listByPerson':
        return await listDatesByPerson(event.personId);

      case 'upcoming':
        return await listUpcomingDates(wxContext.OPENID, event.days || 30);

      default:
        return { success: false, message: '未知操作' };
    }
  } catch (err) {
    console.error('操作失败', err);
    return { success: false, message: err.message || '操作失败' };
  }
};

// 获取用户的所有日期
async function listDates(openid) {
  const { data: dates } = await db
    .collection('dates')
    .where({
      user_id: openid
    })
    .orderBy('date_value', 'asc')
    .get();

  // 获取对应人物信息
  const personIds = [...new Set(dates.map(d => d.person_id))];
  if (personIds.length > 0) {
    const { data: people } = await db
      .collection('important_people')
      .where({ _id: _.in(personIds) })
      .get();

    const personMap = {};
    people.forEach(p => {
      personMap[p._id] = { name: p.name, avatar: p.avatar || '' };
    });

    const data = dates.map(d => ({
      ...d,
      personName: (personMap[d.person_id] || {}).name || '未知',
      personAvatar: (personMap[d.person_id] || {}).avatar || ''
    }));

    return { success: true, data };
  }

  return { success: true, data: dates };
}

// 获取某个人的所有日期
async function listDatesByPerson(personId) {
  const { data } = await db
    .collection('dates')
    .where({
      person_id: personId
    })
    .orderBy('date_value', 'asc')
    .get();

  return { success: true, data };
}

// 获取即将到来的日期
async function listUpcomingDates(openid, days) {
  const now = new Date();
  const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  // 获取所有日期
  const { data: dates } = await db
    .collection('dates')
    .where({
      user_id: openid
    })
    .get();

  // 获取对应的人物
  const personIds = dates.map(d => d.person_id);
  const { data: people } = await db
    .collection('important_people')
    .where({
      _id: _.in(personIds)
    })
    .get();

  const personMap = {};
  people.forEach(p => {
    personMap[p._id] = p;
  });

  // 计算即将到来的日期
  const upcomingDates = [];

  for (const date of dates) {
    const dateValue = new Date(date.date_value);
    const thisYear = now.getFullYear();
    const nextYear = now.getFullYear() + 1;

    // 检查今年
    dateValue.setFullYear(thisYear);
    let daysLeft = Math.floor((dateValue - now) / (24 * 60 * 60 * 1000));

    if (daysLeft < 0) {
      // 已经过去了，检查明年
      dateValue.setFullYear(nextYear);
      daysLeft = Math.floor((dateValue - now) / (24 * 60 * 60 * 1000));
    }

    if (daysLeft >= 0 && daysLeft <= days) {
      const person = personMap[date.person_id];
      if (person) {
        upcomingDates.push({
          ...date,
          personName: person.name,
          personId: person._id,
          personAvatar: person.avatar || '',
          daysLeft: daysLeft,
          dateStr: `${dateValue.getMonth() + 1}月${dateValue.getDate()}日`,
          marker: date.date_type === '生日' ? '🎂' : '❤️'
        });
      }
    }
  }

  // 按日期排序
  upcomingDates.sort((a, b) => a.daysLeft - b.daysLeft);

  return { success: true, data: upcomingDates };
}

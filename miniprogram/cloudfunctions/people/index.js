// cloudfunctions/people/index.js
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
        return await listPeople(wxContext.OPENID);

      case 'get':
        return await getPerson(event.id);

      case 'create':
        return await createPerson(wxContext.OPENID, event);

      case 'update':
        return await updatePerson(event.id, event);

      case 'delete':
        return await deletePerson(event.id);

      default:
        return { success: false, message: '未知操作' };
    }
  } catch (err) {
    console.error('操作失败', err);
    return { success: false, message: err.message || '操作失败' };
  }
};

// 获取用户的所有重要的人
async function listPeople(openid) {
  const { data } = await db
    .collection('important_people')
    .where({
      user_id: openid
    })
    .orderBy('created_at', 'desc')
    .get();

  return { success: true, data };
}

// 获取单个人物信息
async function getPerson(id) {
  const { data } = await db
    .collection('important_people')
    .doc(id)
    .get();

  return { success: true, data };
}

// 创建人物
async function createPerson(openid, eventData) {
  const { name, relationship, gender, birthday, birthday_type, avatar, tags_like, tags_dislike, dates } = eventData;

  const personData = {
    user_id: openid,
    name,
    relationship,
    gender,
    birthday: birthday || null,
    birthday_type: birthday_type || 'solar',
    avatar: avatar || '',
    tags_like: tags_like || [],
    tags_dislike: tags_dislike || [],
    created_at: new Date(),
    updated_at: new Date()
  };

  const { _id } = await db
    .collection('important_people')
    .add({
      data: personData
    });

  // 如果有日期，同时创建
  if (dates && dates.length > 0) {
    const _ = db.command;
    for (const date of dates) {
      await db.collection('dates').add({
        data: {
          user_id: openid,
          person_id: _id,
          date_type: date.date_type,
          date_value: new Date(date.date_value),
          is_lunar: date.is_lunar || false,
          title: date.title || '',
          reminder_days: date.reminder_days || [30, 7, 3, 1],
          created_at: new Date()
        }
      });
    }
  }

  return { success: true, data: { _id, ...personData } };
}

// 更新人物
async function updatePerson(id, eventData) {
  const { name, relationship, gender, birthday, birthday_type, avatar, tags_like, tags_dislike, dates } = eventData;

  const updateData = {
    name,
    relationship,
    gender,
    birthday: birthday || null,
    birthday_type: birthday_type || 'solar',
    avatar: avatar || '',
    tags_like: tags_like || [],
    tags_dislike: tags_dislike || [],
    updated_at: new Date()
  };

  await db
    .collection('important_people')
    .doc(id)
    .update({
      data: updateData
    });

  // 处理日期：先删除旧的，再添加新的
  const { data: oldDates } = await db
    .collection('dates')
    .where({ person_id: id })
    .get();

  for (const oldDate of oldDates) {
    await db.collection('dates').doc(oldDate._id).remove();
  }

  // 添加新日期
  if (dates && dates.length > 0) {
    const { data: person } = await db
      .collection('important_people')
      .doc(id)
      .get();

    for (const date of dates) {
      await db.collection('dates').add({
        data: {
          user_id: person.user_id,
          person_id: id,
          date_type: date.date_type,
          date_value: new Date(date.date_value),
          is_lunar: date.is_lunar || false,
          title: date.title || '',
          reminder_days: date.reminder_days || [30, 7, 3, 1],
          created_at: new Date()
        }
      });
    }
  }

  return { success: true, data: updateData };
}

// 删除人物
async function deletePerson(id) {
  // 删除人物
  await db
    .collection('important_people')
    .doc(id)
    .remove();

  // 删除相关日期
  const { data: dates } = await db
    .collection('dates')
    .where({ person_id: id })
    .get();

  for (const date of dates) {
    await db.collection('dates').doc(date._id).remove();
  }

  return { success: true };
}

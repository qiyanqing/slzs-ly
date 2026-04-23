// 云函数入口文件
const cloud = require('wx-server-sdk');
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

/**
 * 初始化数据库集合和索引
 */
exports.main = async (event, context) => {
  const { action = 'init' } = event;

  try {
    const results = {
      success: true,
      message: '',
      details: {}
    };

    if (action === 'init') {
      // 创建所有集合和索引
      results.details.users = await initUsersCollection();
      results.details.important_people = await initImportantPeopleCollection();
      results.details.dates = await initDatesCollection();
      results.details.gift_records = await initGiftRecordsCollection();
      results.details.recommendations = await initRecommendationsCollection();
      results.details.gifts = await initGiftsCollection();

      results.message = '数据库初始化成功！';
    } else if (action === 'check') {
      // 检查集合是否存在
      results.details = await checkCollections();
      results.message = '检查完成';
    }

    return results;
  } catch (error) {
    console.error('初始化失败:', error);
    return {
      success: false,
      message: `初始化失败: ${error.message}`,
      error: error
    };
  }
};

/**
 * 初始化 users 集合
 */
async function initUsersCollection() {
  try {
    // 检查集合是否存在
    const countResult = await db.collection('users').count();
    const exists = countResult.errMsg === 'collection does not exist' ? false : true;

    if (!exists) {
      // 创建第一条数据来初始化集合
      await db.collection('users').add({
        data: {
          _openid: '{template}',
          nickname: '模板用户',
          avatar: '',
          is_vip: false,
          vip_expire_at: null,
          created_at: new Date(),
          updated_at: new Date()
        }
      });

      // 删除模板数据
      const { data } = await db.collection('users').where({ _openid: '{template}' }).get();
      if (data.length > 0) {
        await db.collection('users').doc(data[0]._id).remove();
      }

      return { success: true, message: 'users 集合创建成功', exists: false };
    }

    return { success: true, message: 'users 集合已存在', exists: true };
  } catch (error) {
    return { success: false, message: `users 集合创建失败: ${error.message}` };
  }
}

/**
 * 初始化 important_people 集合
 */
async function initImportantPeopleCollection() {
  try {
    const countResult = await db.collection('important_people').count();
    const exists = countResult.errMsg === 'collection does not exist' ? false : true;

    if (!exists) {
      await db.collection('important_people').add({
        data: {
          user_id: '{template}',
          name: '模板人物',
          relationship: '朋友',
          gender: '男',
          birthday: '1990-01-01',
          birthday_type: 'solar',
          avatar: '',
          tags_like: [],
          tags_dislike: [],
          created_at: new Date(),
          updated_at: new Date()
        }
      });

      const { data } = await db.collection('important_people').where({ user_id: '{template}' }).get();
      if (data.length > 0) {
        await db.collection('important_people').doc(data[0]._id).remove();
      }

      return { success: true, message: 'important_people 集合创建成功', exists: false };
    }

    return { success: true, message: 'important_people 集合已存在', exists: true };
  } catch (error) {
    return { success: false, message: `important_people 集合创建失败: ${error.message}` };
  }
}

/**
 * 初始化 dates 集合
 */
async function initDatesCollection() {
  try {
    const countResult = await db.collection('dates').count();
    const exists = countResult.errMsg === 'collection does not exist' ? false : true;

    if (!exists) {
      await db.collection('dates').add({
        data: {
          user_id: '{template}',
          person_id: '{template}',
          date_type: '生日',
          date_value: '2024-01-01',
          is_lunar: false,
          title: '',
          reminder_days: [30, 7, 3, 1],
          created_at: new Date()
        }
      });

      const { data } = await db.collection('dates').where({ user_id: '{template}' }).get();
      if (data.length > 0) {
        await db.collection('dates').doc(data[0]._id).remove();
      }

      return { success: true, message: 'dates 集合创建成功', exists: false };
    }

    return { success: true, message: 'dates 集合已存在', exists: true };
  } catch (error) {
    return { success: false, message: `dates 集合创建失败: ${error.message}` };
  }
}

/**
 * 初始化 gift_records 集合
 */
async function initGiftRecordsCollection() {
  try {
    const countResult = await db.collection('gift_records').count();
    const exists = countResult.errMsg === 'collection does not exist' ? false : true;

    if (!exists) {
      await db.collection('gift_records').add({
        data: {
          user_id: '{template}',
          person_id: '{template}',
          gift_name: '模板礼物',
          gift_price: 100,
          gift_image: '',
          buy_url: '',
          platform: '京东',
          date: new Date(),
          reaction: '',
          created_at: new Date()
        }
      });

      const { data } = await db.collection('gift_records').where({ user_id: '{template}' }).get();
      if (data.length > 0) {
        await db.collection('gift_records').doc(data[0]._id).remove();
      }

      return { success: true, message: 'gift_records 集合创建成功', exists: false };
    }

    return { success: true, message: 'gift_records 集合已存在', exists: true };
  } catch (error) {
    return { success: false, message: `gift_records 集合创建失败: ${error.message}` };
  }
}

/**
 * 初始化 recommendations 集合
 */
async function initRecommendationsCollection() {
  try {
    const countResult = await db.collection('recommendations').count();
    const exists = countResult.errMsg === 'collection does not exist' ? false : true;

    if (!exists) {
      await db.collection('recommendations').add({
        data: {
          user_id: '{template}',
          person_id: '{template}',
          occasion: '生日',
          budget_min: 100,
          budget_max: 500,
          keywords: '',
          results: [],
          created_at: new Date()
        }
      });

      const { data } = await db.collection('recommendations').where({ user_id: '{template}' }).get();
      if (data.length > 0) {
        await db.collection('recommendations').doc(data[0]._id).remove();
      }

      return { success: true, message: 'recommendations 集合创建成功', exists: false };
    }

    return { success: true, message: 'recommendations 集合已存在', exists: true };
  } catch (error) {
    return { success: false, message: `recommendations 集合创建失败: ${error.message}` };
  }
}

/**
 * 初始化 gifts 集合
 */
async function initGiftsCollection() {
  try {
    const countResult = await db.collection('gifts').count();
    const exists = countResult.errMsg === 'collection does not exist' ? false : true;

    if (!exists) {
      await db.collection('gifts').add({
        data: {
          name: '香奈儿邂逅柔情淡香水50ml',
          category: '美妆',
          subcategory: '香水',
          price_min: 800,
          price_max: 900,
          tags: ['女生', '18-35岁', '浪漫', '生日', '情人节', '高端'],
          occasions: ['生日', '情人节', '纪念日'],
          relationships: ['女朋友', '妻子', '闺蜜'],
          gender: '女',
          age_min: 18,
          age_max: 35,
          description: '邂逅柔情淡香水，花香调，温柔优雅，适合浪漫女生',
          image_url: '',
          buy_url: '',
          platform: '京东',
          popularity: 95,
          created_at: new Date()
        }
      });

      return { success: true, message: 'gifts 集合创建成功（已添加示例数据）', exists: false };
    }

    return { success: true, message: 'gifts 集合已存在', exists: true };
  } catch (error) {
    return { success: false, message: `gifts 集合创建失败: ${error.message}` };
  }
}

/**
 * 检查所有集合是否存在
 */
async function checkCollections() {
  const collections = ['users', 'important_people', 'dates', 'gift_records', 'recommendations', 'gifts'];
  const results = {};

  for (const collection of collections) {
    try {
      const countResult = await db.collection(collection).count();
      results[collection] = {
        exists: countResult.errMsg !== 'collection does not exist',
        count: countResult.errMsg === 'collection does not exist' ? 0 : countResult.total
      };
    } catch (error) {
      results[collection] = {
        exists: false,
        error: error.message
      };
    }
  }

  return results;
}

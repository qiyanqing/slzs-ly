// 云函数：数据库迁移
// 用于升级数据模型以支持新的功能

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

/**
 * 迁移 important_people 表
 * 将 tags 字段拆分为 tags_like 和 tags_dislike
 */
async function migrateImportantPeople() {
  console.log('开始迁移 important_people 表...');

  try {
    // 获取所有数据（每次最多100条，需要分批处理）
    let allData = [];
    let hasMore = true;
    let skip = 0;

    while (hasMore) {
      const res = await db.collection('important_people')
        .skip(skip)
        .limit(100)
        .get();

      allData = allData.concat(res.data);
      hasMore = res.data.length === 100;
      skip += 100;
    }

    console.log(`找到 ${allData.length} 条记录`);

    let migratedCount = 0;
    let errorCount = 0;

    for (const doc of allData) {
      try {
        // 检查是否已经迁移过
        if (doc.tags_like !== undefined || doc.tags_dislike !== undefined) {
          console.log(`跳过已迁移的记录: ${doc.name} (${doc._id})`);
          continue;
        }

        // 准备更新数据
        const updateData = {
          tags_like: doc.tags || [],
          tags_dislike: []
        };

        // 更新文档
        await db.collection('important_people').doc(doc._id).update({
          data: updateData
        });

        migratedCount++;
        console.log(`✓ 迁移成功: ${doc.name} (${doc._id})`);

      } catch (err) {
        errorCount++;
        console.error(`✗ 迁移失败: ${doc.name} (${doc._id})`, err);
      }
    }

    console.log(`important_people 表迁移完成: 成功${migratedCount}条, 失败${errorCount}条`);

    return {
      success: true,
      migratedCount,
      errorCount,
      total: allData.length
    };

  } catch (err) {
    console.error('迁移 important_people 表失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 迁移 dates 表
 * 将 reminder_days 从 Number 改为 Array
 */
async function migrateDates() {
  console.log('开始迁移 dates 表...');

  try {
    // 获取所有数据（分批处理）
    let allData = [];
    let hasMore = true;
    let skip = 0;

    while (hasMore) {
      const res = await db.collection('dates')
        .skip(skip)
        .limit(100)
        .get();

      allData = allData.concat(res.data);
      hasMore = res.data.length === 100;
      skip += 100;
    }

    console.log(`找到 ${allData.length} 条记录`);

    let migratedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const doc of allData) {
      try {
        // 检查是否已经迁移过
        if (Array.isArray(doc.reminder_days)) {
          console.log(`跳过已迁移的记录: ${doc.date_type} (${doc._id})`);
          skippedCount++;
          continue;
        }

        let reminderDays;

        if (typeof doc.reminder_days === 'number') {
          // 如果是数字，转换为数组
          reminderDays = [doc.reminder_days, 7, 3, 1];
        } else {
          // 如果是 null 或 undefined，使用默认值
          reminderDays = [30, 7, 3, 1];
        }

        // 更新文档
        await db.collection('dates').doc(doc._id).update({
          data: { reminder_days: reminderDays }
        });

        migratedCount++;
        console.log(`✓ 迁移成功: ${doc.date_type} (${doc._id})`);

      } catch (err) {
        errorCount++;
        console.error(`✗ 迁移失败: ${doc.date_type} (${doc._id})`, err);
      }
    }

    console.log(`dates 表迁移完成: 成功${migratedCount}条, 跳过${skippedCount}条, 失败${errorCount}条`);

    return {
      success: true,
      migratedCount,
      skippedCount,
      errorCount,
      total: allData.length
    };

  } catch (err) {
    console.error('迁移 dates 表失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { action } = event;
  const wxContext = cloud.getWXContext();

  console.log('云函数调用:', {
    action,
    openid: wxContext.OPENID,
    event
  });

  // 安全检查：只允许管理员调用
  // TODO: 添加管理员权限验证

  try {
    switch (action) {
      case 'migrateImportantPeople':
        return await migrateImportantPeople();

      case 'migrateDates':
        return await migrateDates();

      case 'migrateAll':
        const peopleResult = await migrateImportantPeople();
        const datesResult = await migrateDates();
        return {
          success: true,
          importantPeople: peopleResult,
          dates: datesResult
        };

      default:
        return {
          success: false,
          message: '未知操作'
        };
    }
  } catch (err) {
    console.error('云函数执行失败:', err);
    return {
      success: false,
      error: err.message
    };
  }
};

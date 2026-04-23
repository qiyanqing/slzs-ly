// 数据库迁移脚本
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
    // 获取所有数据
    const { data } = await db.collection('important_people').get();
    console.log(`找到 ${data.length} 条记录`);

    let migratedCount = 0;
    let errorCount = 0;

    for (const doc of data) {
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
        console.log(`  tags_like: ${JSON.stringify(updateData.tags_like)}`);

      } catch (err) {
        errorCount++;
        console.error(`✗ 迁移失败: ${doc.name} (${doc._id})`, err);
      }
    }

    console.log(`\nimportant_people 表迁移完成:`);
    console.log(`  成功: ${migratedCount} 条`);
    console.log(`  失败: ${errorCount} 条`);

    return { success: true, migratedCount, errorCount };

  } catch (err) {
    console.error('迁移 important_people 表失败:', err);
    return { success: false, error: err.message };
  }
}

/**
 * 迁移 dates 表
 * 将 reminder_days 从 Number 改为 Array
 */
async function migrateDates() {
  console.log('\n开始迁移 dates 表...');

  try {
    // 获取所有数据
    const { data } = await db.collection('dates').get();
    console.log(`找到 ${data.length} 条记录`);

    let migratedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const doc of data) {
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
          console.log(`  reminder_days: ${doc.reminder_days} → [${doc.reminder_days}, 7, 3, 1]`);
        } else {
          // 如果是 null 或 undefined，使用默认值
          reminderDays = [30, 7, 3, 1];
          console.log(`  reminder_days: null → [30, 7, 3, 1]`);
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

    console.log(`\ndates 表迁移完成:`);
    console.log(`  成功: ${migratedCount} 条`);
    console.log(`  跳过: ${skippedCount} 条`);
    console.log(`  失败: ${errorCount} 条`);

    return { success: true, migratedCount, skippedCount, errorCount };

  } catch (err) {
    console.error('迁移 dates 表失败:', err);
    return { success: false, error: err.message };
  }
}

/**
 * 运行所有迁移
 */
async function runMigration() {
  console.log('========================================');
  console.log('开始数据库迁移');
  console.log('========================================\n');

  const results = {
    importantPeople: null,
    dates: null
  };

  // 迁移 important_people 表
  results.importantPeople = await migrateImportantPeople();

  // 迁移 dates 表
  results.dates = await migrateDates();

  // 总结
  console.log('\n========================================');
  console.log('迁移完成');
  console.log('========================================');
  console.log('\n迁移结果:');
  console.log(JSON.stringify(results, null, 2));

  return results;
}

// 导出函数供云函数使用
module.exports = {
  migrateImportantPeople,
  migrateDates,
  runMigration
};

// 如果直接运行此脚本
if (require.main === module) {
  runMigration()
    .then(() => {
      console.log('\n迁移脚本执行完成');
      process.exit(0);
    })
    .catch((err) => {
      console.error('\n迁移脚本执行失败:', err);
      process.exit(1);
    });
}

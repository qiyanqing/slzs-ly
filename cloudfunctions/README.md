# 数据库初始化云函数使用说明

## 功能说明

`init-database` 云函数用于自动创建项目所需的所有数据库集合和初始数据。

## 支持的操作

### 1. 初始化所有集合

```javascript
wx.cloud.callFunction({
  name: 'init-database',
  data: { action: 'init' }
}).then(res => {
  console.log('初始化结果:', res.result);
});
```

**创建的集合：**
- `users` - 用户表
- `important_people` - 重要的人表
- `dates` - 重要日期表
- `gift_records` - 送礼记录表
- `recommendations` - 推荐记录表
- `gifts` - 礼物库表（包含示例数据）

### 2. 检查集合状态

```javascript
wx.cloud.callFunction({
  name: 'init-database',
  data: { action: 'check' }
}).then(res => {
  console.log('集合状态:', res.result);
});
```

返回每个集合是否存在以及文档数量。

## 部署步骤

### 方法一：使用微信开发者工具（推荐）

1. 打开微信开发者工具
2. 在左侧项目目录中找到 `cloudfunctions` 文件夹
3. 右键点击 `init-database` 文件夹
4. 选择「上传并部署：云端安装依赖」
5. 等待部署完成

### 方法二：使用命令行

```bash
# 在项目根目录执行
cd cloudfunctions/init-database
npm install
# 然后在微信开发者工具中右键部署
```

## 使用方法

### 在小程序中调用

可以在「设置」页面添加一个「初始化数据库」按钮：

```javascript
// pages/settings/settings.js
Page({
  onInitDatabase() {
    wx.showLoading({ title: '初始化中...' });

    wx.cloud.callFunction({
      name: 'init-database',
      data: { action: 'init' }
    }).then(res => {
      wx.hideLoading();
      if (res.result.success) {
        wx.showModal({
          title: '初始化成功',
          content: JSON.stringify(res.result.details, null, 2),
          showCancel: false
        });
      } else {
        wx.showModal({
          title: '初始化失败',
          content: res.result.message,
          showCancel: false
        });
      }
    }).catch(err => {
      wx.hideLoading();
      wx.showModal({
        title: '调用失败',
        content: err.errMsg,
        showCancel: false
      });
    });
  }
});
```

### 在云开发控制台测试

1. 打开微信开发者工具
2. 点击「云开发」按钮
3. 进入「云函数」页面
4. 找到 `init-database` 云函数
5. 点击「云端测试」
6. 输入参数：`{ "action": "init" }`
7. 点击「测试」按钮

## 返回结果示例

```json
{
  "success": true,
  "message": "数据库初始化成功！",
  "details": {
    "users": {
      "success": true,
      "message": "users 集合创建成功",
      "exists": false
    },
    "important_people": {
      "success": true,
      "message": "important_people 集合创建成功",
      "exists": false
    },
    "dates": {
      "success": true,
      "message": "dates 集合创建成功",
      "exists": false
    },
    "gift_records": {
      "success": true,
      "message": "gift_records 集合创建成功",
      "exists": false
    },
    "recommendations": {
      "success": true,
      "message": "recommendations 集合创建成功",
      "exists": false
    },
    "gifts": {
      "success": true,
      "message": "gifts 集合创建成功（已添加示例数据）",
      "exists": false
    }
  }
}
```

## 注意事项

1. **幂等性**：可以多次调用初始化，已存在的集合不会被覆盖
2. **模板数据**：使用模板数据来创建集合，创建后会自动删除
3. **示例数据**：`gifts` 集合会保留一条香水示例数据
4. **权限要求**：确保云函数有数据库读写权限

## 后续操作

初始化完成后，建议：

1. 在云开发控制台检查所有集合是否创建成功
2. 为集合配置数据库权限规则（生产环境）
3. 为关键字段创建索引以提升查询性能

## 索引创建建议

在云开发控制台的「数据库」页面，为以下字段创建索引：

- `users`: `openid`（唯一索引）
- `important_people`: `user_id`
- `dates`: `user_id`, `person_id`
- `gift_records`: `user_id`, `person_id`
- `recommendations`: `user_id`
- `gifts`: `price_min, price_max`（复合索引）, `occasions`, `popularity`

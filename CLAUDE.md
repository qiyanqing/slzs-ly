# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

**送礼助手** - 基于AI的智能礼品推荐微信小程序

- **技术栈**：微信小程序原生开发 + 微信云开发（Serverless）
- **核心功能**：AI智能推荐、关系管理、电商对接（京东/抖音）
- **AI引擎**：智谱AI GLM-5 API（支持规则引擎降级）

## 项目结构

```
/miniprogram/          # 小程序前端
  /pages/              # 页面（7个）
  /components/         # 公共组件
  /utils/              # 工具函数
  /images/             # 图片资源（已自动生成）
  app.js               # 应用入口（全局状态管理）
  app.json             # 应用配置（路由、TabBar）
  app.wxss             # 全局样式

/cloudfunctions/       # 云函数后端
  login/               # 用户登录
  people/              # 人物管理CRUD
  dates/               # 日期管理
  recommend/           # AI推荐引擎（分步引导推荐）
  jd-api/              # 京东联盟API对接
  douyin-api/          # 抖音API对接

/database/             # 数据库文档
  初始化说明.md        # 6个集合结构定义

/tools/                # 图标生成工具
  generate-svg-icons.js
  convert-svg-to-png.js
```

## 开发命令

### 云函数部署
在微信开发者工具中操作：
1. 右键云函数文件夹
2. 选择"上传并部署：云端安装依赖"

### 图标生成（如需修改）
```bash
cd tools
npm install
npm start  # 运行 convert-svg-to-png.js
```

## 代码架构要点

### 前端架构
- **页面驱动**：每个页面包含 `.js`、`.wxml`、`.wxss` 三个文件
- **全局状态**：在 `app.js` 中管理 `userInfo`、`openid`、`hasLogin`
- **数据流**：单向数据流，云函数返回 → `setData` 更新视图
- **云函数调用**：统一使用 `wx.cloud.callFunction()`

### 后端架构
- **Action模式**：云函数通过 `action` 参数区分操作（如 `people` 云函数的 list/create/update/delete）
- **统一返回格式**：`{ success, data/message }`
- **错误处理**：所有外部调用必须捕获异常，记录完整上下文

### 数据库集合（6个）
- `users` - 用户信息
- `important_people` - 重要的人
- `dates` - 重要日期
- `gift_records` - 送礼记录
- `recommendations` - 推荐历史
- `gifts` - 礼物库

详细结构见 `/database/初始化说明.md`

## 配置说明

### 小程序配置
- AppID：`miniprogram/project.config.json`
- 路由、TabBar：`miniprogram/app.json`
- 主题色：暖珊瑚 `#E8836B`

### 环境变量配置
在微信云开发控制台配置，不要硬编码在代码中：
- `AI_API_KEY` - 智谱AI API密钥
- `JD_APP_KEY`、`JD_APP_SECRET`、`JD_ACCESS_TOKEN` - 京东API（宙斯平台，可选）
- `JD_UNION_ID`、`JD_PID` - 京东联盟ID和推广位（已内置）
- `DOUYIN_API_KEY`、`DOUYIN_APP_ID` - 抖音API

详见 `/环境变量配置.md`

### 降级策略
- 未配置 `AI_API_KEY` 时，自动使用规则引擎
- 未配置电商API时，返回模拟数据

## 常见任务

### 添加新页面
1. 在 `/miniprogram/pages/` 创建文件夹
2. 创建 `.js`、`.wxml`、`.wxss` 文件
3. 在 `/miniprogram/app.json` 的 `pages` 数组中注册

### 添加新云函数
1. 在 `/cloudfunctions/` 创建文件夹
2. 创建 `index.js` 和 `package.json`（依赖 `wx-server-sdk@~2.6.3`）
3. 在微信开发者工具中部署

### 修改数据库
- 参考 `/database/初始化说明.md`
- 在云开发控制台创建集合
- 或在云函数中使用代码创建

## 重要文档

- 快速开始：`/快速开始.md`
- 产品文档：`/产品文档.md`
- 部署指南：`/部署检查清单.md`
- 环境变量：`/环境变量配置.md`
- 文件清单：`/文件清单.md`

## 开发规范

- 所有回复和注释使用中文
- 修改代码前必须先阅读文件
- 遵循现有代码风格（云函数action模式、统一返回格式）
- API密钥绝对不要硬编码
- 小步提交，每个改动可独立验证
- 不修改项目外的文件

## 注意事项

1. 云函数依赖：所有云函数必须依赖 `wx-server-sdk@~2.6.3`
2. 用户标识：使用 `openid` 作为用户唯一标识
3. 图片资源：已自动生成在 `/miniprogram/images/`
4. 无自动化测试：手动验证功能
5. 无组件化：前端未使用组件，公共组件目录为空

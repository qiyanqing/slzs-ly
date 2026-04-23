// cloudfunctions/recommend/index.js
// 礼物推荐云函数 — 智能引导 + AI品牌对比推荐
const cloud = require('wx-server-sdk');
const axios = require('axios');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

// AI模型配置（智谱AI）
const AI_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const AI_API_KEY = process.env.AI_API_KEY || 'YOUR_ZHIPU_API_KEY';
const AI_MODEL = 'glm-4-flash';

// ========== 日志收集器（日志会通过返回值传回前端，在Console里显示） ==========
const _logs = [];

function log(step, message, data) {
  const msg = `[礼物推荐] ${step}: ${message}`;
  _logs.push(msg);
  console.log(msg);
  if (data !== undefined) {
    const dataStr = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    _logs.push(dataStr);
    console.log('[礼物推荐]', dataStr);
  }
}

function logSeparator() {
  _logs.push('───────────────────────────');
}

function logStart() {
  _logs.push('═══════════════════════════');
}

function logEnd() {
  _logs.push('═══════════════════════════');
}

function getLogs() {
  return _logs.join('\n');
}

// ========== 通用AI调用（流式模式，避免GLM-5思考超时） ==========
async function callAI(messages, temperature, maxTokens, stepTag) {
  log(stepTag, '开始调用AI（流式）', {
    url: AI_API_URL,
    model: AI_MODEL,
    temperature: temperature,
    max_tokens: maxTokens,
    apiKey前8位: AI_API_KEY ? AI_API_KEY.substring(0, 8) + '...' : '未配置'
  });

  try {
    const response = await axios.post(AI_API_URL, {
      model: AI_MODEL,
      messages: messages,
      temperature: temperature,
      max_tokens: maxTokens,
      stream: true
    }, {
      headers: {
        'Authorization': `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      responseType: 'stream',
      timeout: 25000
    });

    // 流式拼接完整响应
    return new Promise((resolve, reject) => {
      let fullContent = '';
      let reasoningContent = '';
      let chunkCount = 0;
      let loggedChunks = 0;

      response.data.on('data', (chunk) => {
        const text = chunk.toString();
        chunkCount++;

        // 解析SSE格式：data: {...}\n\n
        const lines = text.split('\n').filter(line => line.startsWith('data:'));
        for (const line of lines) {
          const jsonStr = line.replace(/^data:\s*/, '').trim();
          if (jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta;

            // 打印前3个chunk的原始结构，看清实际格式
            if (loggedChunks < 3) {
              log(stepTag, `原始chunk #${loggedChunks + 1}`, JSON.stringify(delta || parsed));
              loggedChunks++;
            }

            if (delta) {
              // 思考模型的输出在 reasoning_content 里
              if (delta.reasoning_content) {
                reasoningContent += delta.reasoning_content;
              }
              // 正式内容在 content 里
              if (delta.content) {
                fullContent += delta.content;
              }
            }
          } catch (e) {
            // 忽略解析不完整的chunk
          }
        }
      });

      response.data.on('end', () => {
        log(stepTag, `流式接收完成 (${chunkCount}个chunk, content:${fullContent.length}字, reasoning:${reasoningContent.length}字)`);
        // 优先用正式content，如果没有则用reasoning_content
        const result = fullContent || reasoningContent;
        if (result) {
          resolve(result);
        } else {
          reject(new Error('AI返回内容为空'));
        }
      });

      response.data.on('error', (err) => {
        log(stepTag, '流式读取错误', err.message);
        reject(err);
      });
    });
  } catch (err) {
    const status = err.response ? err.response.status : '无HTTP响应';
    const errData = err.response ? err.response.data : null;
    const errCode = err.code || '';

    log(stepTag, 'AI调用失败', {
      status: status,
      code: errCode,
      message: err.message,
      responseData: errData
    });
    throw err;
  }
}

// ========== 主入口 ==========
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action } = event;

  try {
    let result;
    switch (action) {
      case 'hot':
        result = await getHotGifts();
        break;

      case 'recommend':
        result = await recommendGifts(event);
        break;

      case 'suggestDirections':
        result = await suggestDirections(event, wxContext);
        break;

      case 'searchAndRefine':
        result = await searchAndRefine(event, wxContext);
        break;

      // ========== 新版智能引导推荐 ==========
      case 'analyzeAndSuggest':
        result = await analyzeAndSuggest(event);
        break;

      case 'deepDive':
        result = await deepDive(event);
        break;

      case 'summarizeKeywords':
        result = await summarizeKeywords(event);
        break;

      case 'generateRecommendations':
        result = await generateRecommendations(event, wxContext);
        break;

      case 'saveRecord':
        result = await saveGiftRecord(wxContext.OPENID, event);
        break;

      default:
        result = { success: false, message: '未知操作' };
    }
    // 把日志附加到返回值，前端可以直接 console.log 查看
    result._logs = getLogs();
    return result;
  } catch (err) {
    console.error('[礼物推荐] 操作失败', err);
    return { success: false, message: err.message || '操作失败', _logs: getLogs() };
  }
};

// ========== 步骤1：AI生成礼物方向 ==========
async function suggestDirections(event, wxContext) {
  const { occasion, budgetMin, budgetMax, keywords, personInfo, excludedNames, newContext } = event;
  const startTime = Date.now();

  logStart();
  log('步骤1', 'AI生成礼物方向');

  // 构建输入信息摘要
  const inputInfo = {
    occasion,
    budget: `${budgetMin}-${budgetMax}元`,
    keywords: keywords || '无',
    person: personInfo ? {
      name: personInfo.name || '未知',
      relationship: personInfo.relationship || '未知',
      gender: personInfo.gender || '未知',
      age: personInfo.age ? personInfo.age + '岁' : '未知',
      birthday: personInfo.birthday || '未填写',
      tags_like: personInfo.tags_like || [],
      tags_dislike: personInfo.tags_dislike || [],
      hometown: personInfo.hometown || '未知'
    } : '未提供',
    excluded: excludedNames || [],
    newContext: newContext || ''
  };
  log('步骤1', '输入信息', inputInfo);

  let directions;
  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    // 无AI配置，使用规则引擎降级
    log('步骤1', 'AI未配置，使用规则引擎降级');
    directions = ruleBasedDirections(occasion, budgetMin, budgetMax, personInfo);
  } else {
    try {
      directions = await aiGenerateDirections(occasion, budgetMin, budgetMax, keywords, personInfo, excludedNames, newContext);
    } catch (err) {
      log('步骤1', 'AI调用失败，降级为规则引擎: ' + err.message);
      directions = ruleBasedDirections(occasion, budgetMin, budgetMax, personInfo);
    }
  }

  const duration = Date.now() - startTime;
  log('步骤1', `AI返回${directions.length}个方向 (耗时${duration}ms)`, directions);
  logEnd();

  return { success: true, data: directions };
}

// AI生成礼物方向
async function aiGenerateDirections(occasion, budgetMin, budgetMax, keywords, personInfo, excludedNames, newContext) {
  // 构建人物信息文本
  let personText = '';
  if (personInfo) {
    const tagsLike = (personInfo.tags_like && personInfo.tags_like.length > 0)
      ? personInfo.tags_like.join('、') : '未知';
    const tagsDislike = (personInfo.tags_dislike && personInfo.tags_dislike.length > 0)
      ? personInfo.tags_dislike.join('、') : '无';
    const ageText = personInfo.age ? `${personInfo.age}岁` : '未知（建议引导添加生日）';
    const birthdayInfo = personInfo.birthday ? `（生日：${personInfo.birthday}）` : '（生日未填写）';
    personText = `
【收礼人信息】
- 关系：${personInfo.relationship || '未知'}
- 性别：${personInfo.gender || '未知'}
- 年龄：${ageText}${birthdayInfo}
- 喜好：${tagsLike}
- 忌讳：${tagsDislike}
- 家乡：${personInfo.hometown || '未知'}`;
  }

  // 排除列表
  let excludeText = '';
  if (excludedNames && excludedNames.length > 0) {
    excludeText = `\n\n已排除的方向（不要重复推荐）：${excludedNames.join('、')}`;
  }

  // 用户补充信息
  let contextText = '';
  if (newContext) {
    contextText = `\n\n用户补充信息：${newContext}`;
  }

  const prompt = `你是一位资深礼物顾问，擅长根据收礼人的特点推荐贴心、有创意的礼物。

${personText}

【送礼场景】${occasion || '日常'}
【预算范围】${budgetMin}-${budgetMax}元
${keywords ? '【用户补充】' + keywords : ''}${excludeText}${contextText}

请推荐4-5个礼物方向，要求：
1. 根据TA的喜好、年龄、性别精准匹配
2. 其中1-2个应该是"超出常规但贴心"的惊喜推荐：
   - 考虑地域特色（如果知道家乡，推荐当地特色好物）
   - 考虑文化典故或谐音寓意（如柿子摆件→事事如意）
   - 考虑对方最近的生活变化或兴趣趋势
   - 避免刻板印象（不要局限于"送女生就送口红"）
3. 每个方向用一句话说明为什么适合TA，语气温暖自然
4. 给出适合京东搜索的关键词

返回JSON数组（不要包含其他文字）：
[
  {
    "name": "礼物方向名（简洁，如：拍立得相机）",
    "reason": "一句话说理（温暖自然，像朋友推荐）",
    "tag": "精准匹配" 或 "惊喜推荐",
    "searchKeyword": "京东搜索关键词（如：拍立得 复古相机）",
    "priceHint": "预计价格（如：200-400元）"
  }
]`;

  log('步骤1', 'AI Prompt 内容', prompt);

  const content = await callAI(
    [
      { role: 'system', content: '你是一位资深礼物顾问。只返回JSON数组，不要包含任何其他文字。' },
      { role: 'user', content: prompt }
    ],
    0.8, 1024, '步骤1'
  );
  log('步骤1', 'AI原始返回', content);

  // 解析JSON（容错处理AI输出不完美的情况）
  const jsonMatch = content.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    log('步骤1', 'AI返回格式解析失败，尝试整体解析');
    throw new Error('AI返回格式无法解析');
  }

  let jsonStr = jsonMatch[0];

  // 修复常见AI输出问题：缺少 { 开头的对象
  jsonStr = jsonStr.replace(/,\s*\n\s*"name"/g, ',\n  {\n    "name"');

  // 尝试解析，失败则逐条提取
  let directions;
  try {
    directions = JSON.parse(jsonStr);
  } catch (parseErr) {
    log('步骤1', 'JSON解析失败，尝试逐条提取: ' + parseErr.message);
    // 逐个提取对象
    const objRegex = /\{\s*"name"\s*:[\s\S]*?"searchKeyword"\s*:[\s\S]*?\}/g;
    const matches = jsonStr.match(objRegex);
    if (matches && matches.length > 0) {
      directions = [];
      for (const m of matches) {
        try {
          directions.push(JSON.parse(m));
        } catch (e) {
          // 跳过解析失败的单条
        }
      }
    }
    if (!directions || directions.length === 0) {
      throw new Error('JSON解析失败且无法逐条提取');
    }
  }

  log('步骤1', `成功解析${directions.length}个方向`);
  return directions;
}

// 规则引擎降级：根据场景+关系生成方向
function ruleBasedDirections(occasion, budgetMin, budgetMax, personInfo) {
  const gender = personInfo ? personInfo.gender : '';
  const relationship = personInfo ? personInfo.relationship : '';

  // 通用方向库
  const allDirections = [
    { name: '精致香薰', reason: '温馨的香气能营造居家氛围，适合放松身心', tag: '精准匹配', searchKeyword: '香薰蜡烛 精油', priceHint: `${Math.round(budgetMin * 0.5)}-${budgetMax}元` },
    { name: '蓝牙音箱', reason: '音乐是最好的陪伴，让TA享受好声音', tag: '精准匹配', searchKeyword: '蓝牙音箱 便携', priceHint: `${Math.round(budgetMin * 0.6)}-${budgetMax}元` },
    { name: '手工皮具', reason: '手工制作，温度与质感兼具', tag: '惊喜推荐', searchKeyword: '手工真皮 钱包 卡包', priceHint: `${Math.round(budgetMin * 0.5)}-${Math.round(budgetMax * 0.8)}元` },
    { name: '文创礼盒', reason: '有设计感的文创产品，兼具美感与心意', tag: '惊喜推荐', searchKeyword: '文创礼盒 礼物套装', priceHint: `${budgetMin}-${budgetMax}元` },
    { name: '保温杯套装', reason: '实用的关心，每一天都能感受到温暖', tag: '精准匹配', searchKeyword: '保温杯 礼盒', priceHint: `${Math.round(budgetMin * 0.3)}-${Math.round(budgetMax * 0.6)}元` }
  ];

  // 根据性别微调
  if (gender === '女') {
    allDirections.push(
      { name: '鲜花礼盒', reason: '经典永不过时，鲜花传递美好心意', tag: '精准匹配', searchKeyword: '鲜花 永生花 礼盒', priceHint: `${Math.round(budgetMin * 0.5)}-${budgetMax}元` }
    );
  } else if (gender === '男') {
    allDirections.push(
      { name: '运动装备', reason: '实用的运动好物，关心TA的健康', tag: '精准匹配', searchKeyword: '运动装备 健身', priceHint: `${budgetMin}-${budgetMax}元` }
    );
  }

  return allDirections.slice(0, 5);
}

// ========== 步骤2+3：搜索京东 + AI筛选 ==========
async function searchAndRefine(event, wxContext) {
  const { direction, occasion, budgetMin, budgetMax, keywords, personInfo } = event;
  const startTime = Date.now();

  logStart();
  log('步骤2', '京东商品搜索');
  log('步骤2', '搜索方向', {
    direction: direction.name,
    keyword: direction.searchKeyword,
    priceRange: `${budgetMin}-${budgetMax}元`
  });

  // 搜索京东商品
  let searchResults;
  try {
    const jdResult = await searchJDGoods(direction.searchKeyword, budgetMin, budgetMax);
    if (jdResult.success === false) {
      // 京东API返回了具体错误
      log('步骤2', '京东搜索失败: ' + jdResult.message);
      logEnd();
      return { success: false, data: [], message: '商品搜索失败: ' + jdResult.message };
    }
    searchResults = jdResult;
  } catch (err) {
    log('步骤2', '京东搜索异常: ' + err.message);
    logEnd();
    return { success: false, data: [], message: '商品搜索异常: ' + err.message };
  }

  logSeparator();

  // 如果搜索结果为空，返回提示
  if (searchResults.length === 0) {
    log('步骤3', '无搜索结果，返回提示');
    logEnd();
    return {
      success: true,
      data: [],
      message: '该方向暂无合适商品，请尝试其他方向'
    };
  }

  // AI筛选推荐
  let recommendations;
  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    log('步骤3', 'AI未配置，直接返回搜索结果');
    recommendations = searchResults.slice(0, 5).map(function(item) {
      item.reason = '根据你选择的方向精选推荐，希望TA会喜欢。';
      return item;
    });
  } else {
    try {
      recommendations = await aiRefineResults(direction, occasion, budgetMin, budgetMax, personInfo, searchResults);
    } catch (err) {
      log('步骤3', 'AI筛选失败，直接返回搜索结果: ' + err.message);
      recommendations = searchResults.slice(0, 5).map(function(item) {
        item.reason = '根据你选择的方向精选推荐，希望TA会喜欢。';
        return item;
      });
    }
  }

  const duration = Date.now() - startTime;
  log('步骤3', `最终推荐${recommendations.length}件商品 (总耗时${duration}ms)`, recommendations);
  logEnd();

  // 保存推荐记录
  if (recommendations.length > 0) {
    saveRecommendationRecord({
      occasion: occasion,
      budgetMin: budgetMin,
      budgetMax: budgetMax,
      keywords: (direction ? direction.name : '') + (keywords ? ' ' + keywords : ''),
      personId: event.personId
    }, recommendations).catch(function(err) {
      console.error('[礼物推荐] 保存记录失败', err);
    });
  }

  return { success: true, data: recommendations };
}

// 搜索京东商品（通过 jd-api 云函数）
async function searchJDGoods(keyword, priceMin, priceMax) {
  log('步骤2', '调用 jd-api 云函数', {
    keyword: keyword,
    priceMin: Math.round(priceMin * 0.8),
    priceMax: Math.round(priceMax * 1.1)
  });

  const result = await cloud.callFunction({
    name: 'jd-api',
    data: {
      action: 'search',
      keyword: keyword,
      priceMin: Math.round(priceMin * 0.8),
      priceMax: Math.round(priceMax * 1.1),
      pageSize: 20
    }
  });

  // 打印 jd-api 的日志到推荐日志中
  if (result.result && result.result._logs) {
    log('步骤2', '--- 京东API日志 ---\n' + result.result._logs);
  }

  // jd-api 返回了错误
  if (!result.result || result.result.success === false) {
    const errMsg = (result.result && result.result.message) || '未知错误';
    log('步骤2', 'jd-api返回错误: ' + errMsg);
    return { success: false, message: errMsg };
  }

  const goods = result.result.data || [];
  log('步骤2', `京东返回${goods.length}件商品`, goods.slice(0, 3).map(function(g) {
    return { name: g.name, price: g.price };
  }));

  // 转换为统一格式
  return goods.map(function(g) {
    return {
      name: g.name,
      price: g.price,
      image_url: g.image,
      buy_url: g.link,
      platform: '京东',
      sales: g.sales || 0,
      comments: g.comments || 0
    };
  });
}

// AI筛选推荐结果
async function aiRefineResults(direction, occasion, budgetMin, budgetMax, personInfo, candidates) {
  log('步骤3', 'AI筛选推荐');

  // 构建人物摘要
  let personSummary = '未知';
  if (personInfo) {
    const tags = (personInfo.tags_like && personInfo.tags_like.length > 0)
      ? '，喜欢' + personInfo.tags_like.join('、') : '';
    personSummary = `${personInfo.gender || '未知'}性，${personInfo.relationship || '未知'}关系${tags}`;
  }

  // 构建商品列表
  const candidatesText = candidates.slice(0, 15).map(function(g, i) {
    return `${i + 1}. ${g.name} ¥${g.price} 销量${g.sales || 0}`;
  }).join('\n');

  const prompt = `你是一位礼物顾问。用户选择了"${direction.name}"这个方向（${direction.reason}）。

以下是从京东搜索到的相关商品：

${candidatesText}

收礼人：${personSummary}
预算：${budgetMin}-${budgetMax}元
场景：${occasion || '日常'}

请从中选出3-5个最合适的，为每个商品写一句个性化推荐理由：
- 结合收礼人的特点和这个方向的推荐理由
- 语气温暖自然，像朋友在推荐，不要销售话术
- 不要超过两句话

返回JSON数组（不要包含其他文字）：
[
  {
    "name": "商品名（必须与上面的商品名完全一致）",
    "reason": "个性化推荐理由"
  }
]`;

  const content = await callAI(
    [
      { role: 'system', content: '你是一位温暖的礼物顾问。只返回JSON数组，不要包含其他文字。' },
      { role: 'user', content: prompt }
    ],
    0.6, 600, '步骤3'
  );
  log('步骤3', 'AI筛选原始返回', content);

  // 解析（容错）
  const jsonMatch = content.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new Error('AI返回格式无法解析');
  }

  let jsonStr = jsonMatch[0];
  jsonStr = jsonStr.replace(/,\s*\n\s*"name"/g, ',\n  {\n    "name"');

  let aiResults;
  try {
    aiResults = JSON.parse(jsonStr);
  } catch (e) {
    log('步骤3', 'JSON解析失败，尝试逐条提取');
    const objRegex = /\{\s*"name"\s*:[\s\S]*?"reason"\s*:[\s\S]*?\}/g;
    const matches = jsonStr.match(objRegex);
    aiResults = [];
    if (matches) {
      for (const m of matches) {
        try { aiResults.push(JSON.parse(m)); } catch (e2) {}
      }
    }
    if (aiResults.length === 0) throw e;
  }

  // 匹配回原始商品数据（模糊匹配）
  const recommendations = [];
  for (const rec of aiResults) {
    const matched = candidates.find(function(g) {
      return g.name === rec.name || g.name.includes(rec.name) || rec.name.includes(g.name);
    });
    if (matched) {
      recommendations.push({
        name: matched.name,
        price: matched.price,
        image_url: matched.image_url,
        buy_url: matched.buy_url,
        platform: matched.platform,
        reason: rec.reason
      });
    }
  }

  // 如果AI匹配不到任何商品，取前3个
  if (recommendations.length === 0) {
    log('步骤3', 'AI未匹配到商品，取搜索结果前3个');
    return candidates.slice(0, 3).map(function(item) {
      item.reason = '根据你选择的方向精选推荐。';
      return item;
    });
  }

  return recommendations;
}

// ========== 旧接口保留（兼容） ==========
async function recommendGifts(event) {
  const { occasion, budgetMin, budgetMax, keywords, personInfo } = event;

  const candidates = await getCandidatesFromDB(occasion, budgetMin, budgetMax);

  let allCandidates = [...candidates];
  if (candidates.length < 20) {
    const apiGifts = await getGiftsFromAPI(occasion, budgetMin, budgetMax, keywords);
    allCandidates = [...allCandidates, ...apiGifts];
  }

  const recommendations = await callAIRecommend(occasion, budgetMin, budgetMax, keywords, personInfo, allCandidates);

  if (recommendations.length > 0) {
    await saveRecommendationRecord(event, recommendations);
  }

  return { success: true, data: recommendations };
}

// 从数据库获取候选礼物
async function getCandidatesFromDB(occasion, budgetMin, budgetMax) {
  const query = {
    price_min: _.gte(budgetMin * 0.8),
    price_max: _.lte(budgetMax * 1.1)
  };
  if (occasion) {
    query.occasions = occasion;
  }

  const { data } = await db
    .collection('gifts')
    .where(query)
    .limit(50)
    .get();

  return data.map(g => ({
    name: g.name,
    price: g.price,
    description: g.description,
    image_url: g.image_url,
    buy_url: g.buy_url,
    platform: g.platform
  }));
}

// 从电商API获取礼物（旧接口兼容）
async function getGiftsFromAPI(occasion, budgetMin, budgetMax, keywords) {
  try {
    let searchKeyword = occasion;
    if (keywords) {
      searchKeyword += ' ' + keywords;
    }
    const results = await searchJDGoods(searchKeyword, budgetMin, budgetMax);
    return results;
  } catch (err) {
    console.error('[礼物推荐] 调用电商API失败', err);
    return [];
  }
}

// AI推荐（旧接口兼容）
async function callAIRecommend(occasion, budgetMin, budgetMax, keywords, personInfo, candidates) {
  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    return ruleBasedRecommend(candidates);
  }

  try {
    let userInfoText = '';
    if (personInfo) {
      const tagsLike = personInfo.tags_like && personInfo.tags_like.length > 0
        ? personInfo.tags_like.join('、') : '无';
      const tagsDislike = personInfo.tags_dislike && personInfo.tags_dislike.length > 0
        ? personInfo.tags_dislike.join('、') : '无';
      userInfoText = `
送礼对象信息：
- 姓名：${personInfo.name}
- 关系：${personInfo.relationship}
- 性别：${personInfo.gender}
- 年龄：${personInfo.age}
- 喜欢的标签：${tagsLike}
- 不喜欢的标签：${tagsDislike}`;
    }

    const candidatesText = candidates.slice(0, 20).map((g, i) =>
      `${i + 1}. ${g.name}：${g.description || ''}，价格¥${g.price}`
    ).join('\n');

    const prompt = `你是一位专业的送礼顾问。
${userInfoText}
用户需求：
- 场景：${occasion}
- 预算：¥${budgetMin} - ¥${budgetMax}
${keywords ? '- 其他要求：' + keywords : ''}
候选礼物：
${candidatesText}
请推荐5-8个最合适的礼物，并给出推荐理由。返回JSON格式：
{
  "recommendations": [
    { "name": "礼物名称", "price": 价格, "reason": "推荐理由", "score": 推荐分数 }
  ]
}`;

    const content = await callAI(
      [
        { role: 'system', content: '你是一位专业的送礼顾问，擅长根据用户需求推荐最合适的礼物。' },
        { role: 'user', content: prompt }
      ],
      0.7, 2000, 'AI推荐'
    );
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return ruleBasedRecommend(candidates);
    }

    const aiResult = JSON.parse(jsonMatch[0]);
    const recommendations = [];
    for (const rec of aiResult.recommendations || []) {
      const gift = candidates.find(g => g.name === rec.name);
      if (gift) {
        recommendations.push({ ...gift, reason: rec.reason });
      }
    }
    return recommendations;
  } catch (err) {
    console.error('[礼物推荐] AI推荐失败', err);
    return ruleBasedRecommend(candidates);
  }
}

// 规则推荐（旧接口降级）
function ruleBasedRecommend(candidates) {
  const selected = candidates.slice(0, 8);
  const reasons = [
    '这份礼物既有品质又有温度，相信TA会喜欢。',
    '精心挑选的礼物，希望能给TA带来惊喜和感动。',
    '实用又有心意，是一份贴心的选择。',
    '简约而不简单，符合TA的品味。',
    '礼物本身不重要，重要的是你的心意。',
    '希望这份礼物能让TA感受到你的用心。'
  ];
  return selected.map((gift, index) => ({ ...gift, reason: reasons[index % reasons.length] }));
}

// ========== 热门推荐 ==========
async function getHotGifts() {
  const { data } = await db
    .collection('gifts')
    .where({ popularity: _.gte(80) })
    .limit(10)
    .get();

  if (data.length > 0) {
    return { success: true, data: data.map(g => ({
      id: g._id, name: g.name, price: g.price, image: g.image_url, platform: g.platform
    })) };
  }
  return { success: true, data: getDefaultHotGifts() };
}

function getDefaultHotGifts() {
  return [
    { id: '1', name: '香奈儿邂逅柔情淡香水50ml', price: 850, image: 'https://img14.360buyimg.com/n1/jfs/t1/123456/30/12345/123456/640b4f12Ed123456.jpg', platform: '京东' },
    { id: '2', name: '小米手环8', price: 299, image: 'https://img14.360buyimg.com/n1/jfs/t1/234567/31/23456/234567/640b4f12Ed234567.jpg', platform: '京东' },
    { id: '3', name: '星巴克咖啡豆礼盒', price: 328, image: 'https://img14.360buyimg.com/n1/jfs/t1/345678/32/34567/345678/640b4f12Ed345678.jpg', platform: '京东' }
  ];
}

// ========== 记录保存 ==========
async function saveRecommendationRecord(event, recommendations) {
  const { occasion, budgetMin, budgetMax, keywords, personId } = event;
  await db.collection('recommendations').add({
    data: {
      user_id: cloud.getWXContext().OPENID,
      person_id: personId || null,
      occasion,
      budget_min: budgetMin,
      budget_max: budgetMax,
      keywords: keywords || '',
      results: recommendations.map(r => ({
        name: r.name, price: r.price, reason: r.reason,
        image_url: r.image_url, platform: r.platform
      })),
      created_at: new Date()
    }
  });
}

async function saveGiftRecord(openid, event) {
  const { personId, giftName, giftPrice, giftImage, buyUrl, platform, occasion } = event;
  await db.collection('gift_records').add({
    data: {
      user_id: openid,
      person_id: personId || null,
      gift_name: giftName,
      gift_price: giftPrice,
      gift_image: giftImage,
      buy_url: buyUrl,
      platform: platform,
      occasion: occasion,
      date: new Date(),
      created_at: new Date()
    }
  });
  return { success: true };
}

// ============================================================
// ========== 新版智能引导推荐（4个action） ==========
// ============================================================

// ========== 第1轮：分析已有信息，生成维度标签 ==========
async function analyzeAndSuggest(event) {
  const { personInfo, occasion, budgetMin, budgetMax } = event;
  const startTime = Date.now();

  logStart();
  log('引导-第1轮', 'AI分析信息缺口，生成维度标签');

  // 构建已有信息摘要
  const existingInfo = buildExistingInfoSummary(personInfo, occasion, budgetMin, budgetMax);
  log('引导-第1轮', '已有信息', existingInfo);

  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    log('引导-第1轮', 'AI未配置，使用预设标签');
    const fallback = getPresetDimensionTags();
    logEnd();
    return { success: true, data: fallback };
  }

  try {
    const prompt = `你是送礼分析专家。根据以下已有的信息，分析还有哪些维度能帮助更精准推荐礼物，生成维度标签组。

已有信息：
${JSON.stringify(existingInfo, null, 2)}

要求：
1. 只生成信息中缺失或不够明确的维度（已有的不要重复问）
2. 生成3-6个维度，每个维度包含3-6个预设标签选项
3. 特别关注以下容易忽略但很有价值的维度：
   - 地域文化（对方是哪里人？有没有地域特色的礼物？送礼人自己的地域是否可以表达诚意？）
   - 名字寓意（对方名字有没有谐音或寓意可以关联？比如"馨"→星星、馨香）
   - 兴趣爱好细分（不只是大类，要细分到具体偏好）
   - 星座/生肖（是否在意这些？生日可以推算星座）
   - 生活习惯（早睡早起？熬夜党？宅家？户外？）
   - 审美风格（简约/复古/可爱/高级感/文艺范）
   - 饮食偏好（甜食控？辣条党？养生派？）
   - 职业特征（上班族？学生？自由职业？需要什么职场好物？）
   - 感情表达方式（喜欢实用型？仪式感型？惊喜型？）
4. 每个维度都要有"不需要"选项，让用户可以跳过
5. 标签要口语化、温暖、像朋友在聊天

严格返回JSON格式（不要包含其他文字）：
{
  "dimensions": [
    {
      "id": "dimension_id",
      "title": "维度标题（带emoji，如：🌍 地域文化）",
      "description": "一句话说明为什么这个维度重要",
      "tags": ["标签1", "标签2", "标签3", "标签4", "自定义"],
      "canSkip": true
    }
  ]
}`;

    log('引导-第1轮', 'Prompt内容', prompt);

    const content = await callAI(
      [
        { role: 'system', content: '你是送礼分析专家。只返回JSON，不要包含任何其他文字。' },
        { role: 'user', content: prompt }
      ],
      0.7, 1500, '引导-第1轮'
    );

    log('引导-第1轮', 'AI原始返回', content);

    const parsed = parseAIJson(content, '引导-第1轮');
    if (parsed && parsed.dimensions) {
      const duration = Date.now() - startTime;
      log('引导-第1轮', `生成${parsed.dimensions.length}个维度 (耗时${duration}ms)`);
      logEnd();
      return { success: true, data: parsed.dimensions };
    }

    throw new Error('解析维度数据失败');

  } catch (err) {
    log('引导-第1轮', 'AI生成失败，使用预设标签: ' + err.message);
    const fallback = getPresetDimensionTags();
    logEnd();
    return { success: true, data: fallback };
  }
}

// ========== 第2轮：根据用户选择深挖 ==========
async function deepDive(event) {
  const { personInfo, occasion, budgetMin, budgetMax, selectedTags } = event;
  const startTime = Date.now();

  logStart();
  log('引导-第2轮', 'AI根据用户选择深挖');
  log('引导-第2轮', '用户已选标签', selectedTags);

  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    log('引导-第2轮', 'AI未配置，返回空深挖');
    logEnd();
    return { success: true, data: [] };
  }

  try {
    const existingInfo = buildExistingInfoSummary(personInfo, occasion, budgetMin, budgetMax);

    const prompt = `你是送礼分析专家。用户已经做了一轮选择，请根据TA的选择，挖掘更深层的偏好。

已有信息：
${JSON.stringify(existingInfo, null, 2)}

用户已选标签：
${JSON.stringify(selectedTags, null, 2)}

要求：
1. 根据用户选择的标签，追问2-4个更深层的维度
2. 比如选了"音乐"→追问"演奏还是听歌？古典还是流行？"
3. 比如选了"南方人"→追问"广式/江南/闽南？"
4. 比如选了"在意星座"→追问具体星座或星座特征
5. 如果用户选择太少，可以补充1-2个基础维度
6. 如果用户选得很全面了，可以只追问1-2个细节
7. 每个维度3-5个标签 + "自定义"
8. 标签口语化、温暖

严格返回JSON格式：
{
  "dimensions": [
    {
      "id": "dimension_id",
      "title": "维度标题（带emoji）",
      "description": "一句话说明",
      "tags": ["标签1", "标签2", "标签3", "自定义"],
      "canSkip": true,
      "relatedTo": "关联的第1轮选择"
    }
  ]
}`;

    log('引导-第2轮', 'Prompt内容', prompt);

    const content = await callAI(
      [
        { role: 'system', content: '你是送礼分析专家。只返回JSON，不要包含其他文字。' },
        { role: 'user', content: prompt }
      ],
      0.6, 1200, '引导-第2轮'
    );

    log('引导-第2轮', 'AI原始返回', content);

    const parsed = parseAIJson(content, '引导-第2轮');
    if (parsed && parsed.dimensions) {
      const duration = Date.now() - startTime;
      log('引导-第2轮', `深挖${parsed.dimensions.length}个维度 (耗时${duration}ms)`);
      logEnd();
      return { success: true, data: parsed.dimensions };
    }

    throw new Error('解析深挖数据失败');

  } catch (err) {
    log('引导-第2轮', 'AI深挖失败: ' + err.message);
    logEnd();
    return { success: true, data: [] };
  }
}

// ========== 第3轮：总结关键词供用户审核 ==========
async function summarizeKeywords(event) {
  const { personInfo, occasion, budgetMin, budgetMax, allSelectedTags } = event;
  const startTime = Date.now();

  logStart();
  log('引导-第3轮', 'AI总结关键词');
  log('引导-第3轮', '所有已选标签', allSelectedTags);

  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    const summary = buildRuleBasedSummary(personInfo, occasion, budgetMin, budgetMax, allSelectedTags);
    logEnd();
    return { success: true, data: summary };
  }

  try {
    const existingInfo = buildExistingInfoSummary(personInfo, occasion, budgetMin, budgetMax);

    const prompt = `你是送礼顾问。请根据以下信息，总结一份送礼画像，提炼出对选礼物最有价值的关键洞察。

已有信息：
${JSON.stringify(existingInfo, null, 2)}

用户选择的标签：
${JSON.stringify(allSelectedTags, null, 2)}

要求：
1. 用温暖、朋友聊天的语气总结
2. 提炼出3-6个关键洞察（对选礼物最有帮助的点）
3. 每个洞察要说明为什么这个点对选礼物重要
4. 特别关注名字寓意、地域文化、个性特征等有创意的角度
5. 生成最终的推荐关键词列表（用于后续AI推荐）

严格返回JSON格式：
{
  "summary": {
    "personProfile": "一段话总结收礼人画像（温暖自然的语气）",
    "insights": [
      {
        "text": "洞察描述",
        "why": "为什么对选礼物重要"
      }
    ],
    "keywords": ["关键词1", "关键词2", "关键词3"],
    "giftStyle": "推荐风格（如：温馨实用、文艺清新、惊喜创意等）"
  }
}`;

    log('引导-第3轮', 'Prompt内容', prompt);

    const content = await callAI(
      [
        { role: 'system', content: '你是温暖的送礼顾问。只返回JSON，不要包含其他文字。' },
        { role: 'user', content: prompt }
      ],
      0.5, 1000, '引导-第3轮'
    );

    log('引导-第3轮', 'AI原始返回', content);

    const parsed = parseAIJson(content, '引导-第3轮');
    if (parsed && parsed.summary) {
      const duration = Date.now() - startTime;
      log('引导-第3轮', `总结完成 (耗时${duration}ms)`, parsed.summary);
      logEnd();
      return { success: true, data: parsed.summary };
    }

    throw new Error('解析总结数据失败');

  } catch (err) {
    log('引导-第3轮', 'AI总结失败，使用规则降级: ' + err.message);
    const summary = buildRuleBasedSummary(personInfo, occasion, budgetMin, budgetMax, allSelectedTags);
    logEnd();
    return { success: true, data: summary };
  }
}

// ========== 最终推荐：生成5个品类 + 品牌对比 ==========
async function generateRecommendations(event, wxContext) {
  const { personInfo, occasion, budgetMin, budgetMax, allSelectedTags, summary } = event;
  const startTime = Date.now();

  logStart();
  log('最终推荐', 'AI生成品类推荐 + 品牌对比');

  const inputInfo = {
    occasion,
    budget: `${budgetMin}-${budgetMax}元`,
    person: personInfo ? {
      name: personInfo.name || '未知',
      relationship: personInfo.relationship || '未知',
      gender: personInfo.gender || '未知',
      age: personInfo.age || '未知'
    } : '未提供',
    selectedTags: allSelectedTags || [],
    summary: summary || '无'
  };
  log('最终推荐', '输入信息', inputInfo);

  if (!AI_API_KEY || AI_API_KEY === 'YOUR_ZHIPU_API_KEY') {
    log('最终推荐', 'AI未配置，使用预设推荐');
    const fallback = getPresetRecommendations(occasion, budgetMin, budgetMax, personInfo);
    logEnd();
    return { success: true, data: fallback };
  }

  try {
    const existingInfo = buildExistingInfoSummary(personInfo, occasion, budgetMin, budgetMax);
    const summaryText = summary ? (typeof summary === 'string' ? summary : JSON.stringify(summary)) : '无额外总结';
    const tagsText = allSelectedTags ? JSON.stringify(allSelectedTags) : '无';

    const prompt = `你是资深礼物顾问，同时也是产品测评专家。请根据以下信息，推荐5个礼物品类方向，并为每个品类做品牌/型号对比分析。

收礼人信息：
${JSON.stringify(existingInfo, null, 2)}

用户选择的标签：${tagsText}

AI总结的关键洞察：${summaryText}

预算范围：${budgetMin}-${budgetMax}元

要求：
1. 推荐5个不同的礼物品类方向，覆盖不同风格：
   - 2-3个精准匹配方向（直接对应TA的喜好和需求）
   - 1-2个创意惊喜方向（考虑名字寓意、地域文化、谐音等有趣角度）
2. 每个品类方向下推荐3-5个具体品牌/型号，进行对比
3. 对比要包括：价格区间、主要优点(2-3个)、主要缺点(1-2个)
4. 从中选出一个最佳推荐，写明理由
5. 每个品类附上2-3个搜索关键词（用户可以去京东/淘宝搜）
6. 价格要符合预算范围（可以适当超出10-20%）
7. 品牌要真实存在、市面上确实能买到的
8. 给每个品类一个emoji标识

严格返回JSON格式：
{
  "categories": [
    {
      "name": "品类名称",
      "theme": "主题标签（如：寓意礼物、实用好物、创意惊喜）",
      "emoji": "emoji",
      "reason": "为什么推荐这个品类方向（2-3句话，温暖自然）",
      "searchKeywords": ["搜索关键词1", "搜索关键词2"],
      "products": [
        {
          "brand": "品牌名",
          "model": "具体型号/产品名",
          "priceRange": "价格区间（如：299-399元）",
          "pros": ["优点1", "优点2"],
          "cons": ["缺点1"],
          "recommend": false
        }
      ],
      "finalPick": {
        "brand": "最佳推荐的品牌",
        "model": "最佳推荐的型号",
        "reason": "最终推荐理由（为什么选这个而不是其他，温暖自然）"
      }
    }
  ]
}`;

    log('最终推荐', 'Prompt内容', prompt);

    const content = await callAI(
      [
        { role: 'system', content: '你是资深礼物顾问和产品测评专家。只返回JSON，不要包含任何其他文字。确保推荐的品牌和产品是真实存在的。' },
        { role: 'user', content: prompt }
      ],
      0.7, 3000, '最终推荐'
    );

    log('最终推荐', 'AI原始返回', content);

    const parsed = parseAIJson(content, '最终推荐');
    if (parsed && parsed.categories && parsed.categories.length > 0) {
      const duration = Date.now() - startTime;
      log('最终推荐', `生成${parsed.categories.length}个品类方向 (耗时${duration}ms)`, parsed.categories);

      // 保存推荐记录
      saveRecommendationRecord({
        occasion: occasion,
        budgetMin: budgetMin,
        budgetMax: budgetMax,
        keywords: (allSelectedTags || []).join(','),
        personId: event.personId
      }, parsed.categories.map(function(cat) {
        return {
          name: cat.name,
          price: cat.finalPick ? cat.finalPick.priceRange : '',
          reason: cat.reason,
          image_url: '',
          platform: 'AI推荐'
        };
      })).catch(function(err) {
        console.error('[礼物推荐] 保存记录失败', err);
      });

      logEnd();
      return { success: true, data: parsed.categories };
    }

    throw new Error('解析推荐数据失败');

  } catch (err) {
    log('最终推荐', 'AI推荐失败，使用预设推荐: ' + err.message);
    const fallback = getPresetRecommendations(occasion, budgetMin, budgetMax, personInfo);
    logEnd();
    return { success: true, data: fallback };
  }
}

// ========== 工具函数 ==========

// 构建已有信息摘要
function buildExistingInfoSummary(personInfo, occasion, budgetMin, budgetMax) {
  const info = {
    occasion: occasion || '未指定',
    budget: budgetMin && budgetMax ? `${budgetMin}-${budgetMax}元` : '未指定'
  };

  if (personInfo) {
    info.person = {
      name: personInfo.name || '未知',
      relationship: personInfo.relationship || '未知',
      gender: personInfo.gender || '未知',
      age: personInfo.age || '未知',
      birthday: personInfo.birthday || '未知',
      tags_like: personInfo.tags_like || [],
      tags_dislike: personInfo.tags_dislike || [],
      hometown: personInfo.hometown || '未知'
    };
  } else {
    info.person = null;
  }

  return info;
}

// 通用JSON解析（容错）
function parseAIJson(content, tag) {
  // 尝试直接解析
  try {
    return JSON.parse(content);
  } catch (e) {
    // 尝试提取JSON对象
  }

  // 尝试提取 {...} 格式
  const objMatch = content.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      return JSON.parse(objMatch[0]);
    } catch (e) {
      log(tag, 'JSON对象提取解析失败: ' + e.message);
    }
  }

  // 尝试提取 [...] 格式
  const arrMatch = content.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      return { dimensions: JSON.parse(arrMatch[0]) };
    } catch (e) {
      log(tag, 'JSON数组提取解析失败: ' + e.message);
    }
  }

  log(tag, '所有JSON解析方式均失败');
  return null;
}

// 预设维度标签（AI降级时使用）
function getPresetDimensionTags() {
  return [
    {
      id: 'region',
      title: '🌍 地域文化',
      description: '对方的家乡或你所在的地域，可能有特别的礼物灵感',
      tags: ['北方人', '南方人', '海外', '少数民族', '不涉及地域', '自定义'],
      canSkip: true
    },
    {
      id: 'hobby',
      title: '🎵 兴趣爱好',
      description: '了解TA的兴趣，推荐更对味的礼物',
      tags: ['音乐', '运动健身', '阅读', '美食', '旅行', '手工', '摄影', '游戏', '自定义'],
      canSkip: true
    },
    {
      id: 'lifestyle',
      title: '🏠 生活状态',
      description: 'TA的生活习惯影响什么样的礼物最实用',
      tags: ['宅家达人', '户外爱好者', '职场白领', '学生党', '宝妈/奶爸', '自由职业', '自定义'],
      canSkip: true
    },
    {
      id: 'aesthetic',
      title: '✨ 审美偏好',
      description: 'TA更喜欢什么风格的东西',
      tags: ['简约素雅', '可爱萌系', '高级质感', '文艺清新', '复古怀旧', '潮流时尚', '自定义'],
      canSkip: true
    },
    {
      id: 'zodiac',
      title: '🔮 星座/生肖',
      description: 'TA是否在意这些？可以作为创意灵感',
      tags: ['很在意', '有点兴趣', '不在意', '自定义'],
      canSkip: true
    },
    {
      id: 'emotion',
      title: '💝 感情表达',
      description: 'TA更喜欢什么样的礼物表达方式',
      tags: ['实用主义', '仪式感满满', '惊喜创意', '低调温馨', '自定义'],
      canSkip: true
    }
  ];
}

// 预设推荐（AI降级时使用）
function getPresetRecommendations(occasion, budgetMin, budgetMax, personInfo) {
  const gender = personInfo ? personInfo.gender : '';
  const mid = Math.round((budgetMin + budgetMax) / 2);

  return [
    {
      name: '精致香薰蜡烛',
      theme: '温馨陪伴',
      emoji: '🕯️',
      reason: '温馨的香气能营造居家氛围，适合放松身心，是一份温暖又有品味的礼物。',
      searchKeywords: ['香薰蜡烛 礼盒', '精油香薰 家用'],
      products: [
        { brand: '野兽派', model: '经典系列香薰蜡烛', priceRange: `${Math.round(mid*0.3)}-${Math.round(mid*0.5)}元`, pros: ['品牌知名度高', '包装精美'], cons: ['价格偏高'], recommend: false },
        { brand: '观夏', model: '东方香薰蜡烛', priceRange: `${Math.round(mid*0.3)}-${Math.round(mid*0.6)}元`, pros: ['国产品牌', '东方香调独特'], cons: ['线下门店少'], recommend: true },
        { brand: 'Voluspa', model: '马卡龙香薰蜡烛', priceRange: `${Math.round(mid*0.2)}-${Math.round(mid*0.4)}元`, pros: ['性价比高', '香味持久'], cons: ['包装一般'], recommend: false }
      ],
      finalPick: { brand: '观夏', model: '东方香薰蜡烛', reason: '国风品牌调性独特，东方香调有文化底蕴，送礼有面子。' }
    },
    {
      name: '蓝牙音箱',
      theme: '实用好物',
      emoji: '🔊',
      reason: '音乐是最好的陪伴，让TA享受好声音，实用又有品质。',
      searchKeywords: ['蓝牙音箱 便携', '蓝牙音箱 礼物'],
      products: [
        { brand: 'JBL', model: 'GO3 便携蓝牙音箱', priceRange: `${Math.round(mid*0.2)}-${Math.round(mid*0.4)}元`, pros: ['便携小巧', '防水设计'], cons: ['音质一般'], recommend: false },
        { brand: 'Marshall', model: 'Emberton II', priceRange: `${Math.round(mid*0.6)}-${Math.round(mid*0.9)}元`, pros: ['复古颜值高', '音质出色'], cons: ['体积较大'], recommend: true },
        { brand: 'Bose', model: 'SoundLink Micro', priceRange: `${Math.round(mid*0.4)}-${Math.round(mid*0.6)}元`, pros: ['音质均衡', '品牌口碑好'], cons: ['外观朴素'], recommend: false }
      ],
      finalPick: { brand: 'Marshall', model: 'Emberton II', reason: '复古设计颜值在线，音质出色，送礼有面子。' }
    }
  ];
}

// 规则引擎降级的总结
function buildRuleBasedSummary(personInfo, occasion, budgetMin, budgetMax, allSelectedTags) {
  const tags = allSelectedTags || [];
  const flatTags = Array.isArray(tags) ? tags.flat() : [];

  return {
    personProfile: personInfo
      ? `${personInfo.name || 'TA'}是你的${personInfo.relationship || '朋友'}，${personInfo.gender === '女' ? '女生' : personInfo.gender === '男' ? '男生' : ''}，${personInfo.age ? personInfo.age + '岁' : '年龄未知'}。`
      : '一位特别的人。',
    insights: flatTags.slice(0, 5).map(function(tag) {
      return { text: tag, why: '这是你选择的偏好，会帮助精准推荐。' };
    }),
    keywords: flatTags.slice(0, 8),
    giftStyle: '综合推荐'
  };
}

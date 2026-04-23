// cloudfunctions/jd-api/index.js
// 京东联盟API — 纯真实调用，无mock
//
// 配置（已内置，也可通过环境变量覆盖）：
//   JD_APP_KEY     = a46f5ef4e66ef2af8c89502db7d7ca4b
//   JD_APP_SECRET  = e6ffa1cbb3de4b72ab058758b4353c2b
//   JD_UNION_ID    = 2037885009
//   JD_PID         = 2037885009_4103116473_3104424177
//   JD_ACCESS_TOKEN = OAuth授权后的token（环境变量配置）

const cloud = require('wx-server-sdk');
const axios = require('axios');
const crypto = require('crypto');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const JD_API_URL = 'https://router.jd.com/api';
const APP_KEY = process.env.JD_APP_KEY || 'a46f5ef4e66ef2af8c89502db7d7ca4b';
const APP_SECRET = process.env.JD_APP_SECRET || 'e6ffa1cbb3de4b72ab058758b4353c2b';
const ACCESS_TOKEN = process.env.JD_ACCESS_TOKEN || '';
const UNION_ID = process.env.JD_UNION_ID || '2037885009';
const PID = process.env.JD_PID || '2037885009_4103116473_3104424177';

// ========== 日志收集器 ==========
const _logs = [];

function log(tag, message, data) {
  const msg = `[京东API][${tag}] ${message}`;
  _logs.push(msg);
  console.log(msg);
  if (data !== undefined) {
    const dataStr = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    _logs.push(dataStr);
    console.log('[京东API]', dataStr);
  }
}

function getLogs() {
  return _logs.join('\n');
}

// ========== 主入口 ==========
exports.main = async (event, context) => {
  const { action } = event;

  try {
    let result;
    switch (action) {
      case 'search':
        result = await searchGoods(event);
        break;

      case 'getGoodsDetail':
        result = await getGoodsDetail(event);
        break;

      case 'generateUrl':
        result = await generatePromotionUrl(event);
        break;

      case 'checkConfig':
        result = {
          success: true,
          data: {
            appKey: APP_KEY ? APP_KEY.substring(0, 8) + '...' : '未配置',
            appSecret: APP_SECRET ? '已配置' : '未配置',
            accessToken: ACCESS_TOKEN ? ACCESS_TOKEN.substring(0, 8) + '...' : '未配置（部分接口可能需要）',
            unionId: UNION_ID,
            pid: PID
          }
        };
        break;

      default:
        result = { success: false, message: '未知操作: ' + action };
    }
    result._logs = getLogs();
    return result;
  } catch (err) {
    console.error('[京东API] 操作失败', err);
    return { success: false, message: err.message || 'API调用失败', _logs: getLogs() };
  }
};

// ========== 生成签名（MD5方式） ==========
function generateSign(params) {
  // 京东联盟签名规则：secret + key1value1key2value2... + secret → MD5 → 大写
  // 注意：空值参数不参与签名
  const sortedKeys = Object.keys(params).filter(key => key !== 'sign' && params[key] !== '').sort();
  const signString = sortedKeys
    .map(key => `${key}${params[key]}`)
    .join('');

  const fullSignStr = APP_SECRET + signString + APP_SECRET;

  log('签名', '签名方式: MD5, 待签名字符串长度: ' + fullSignStr.length);

  const sign = crypto
    .createHash('md5')
    .update(fullSignStr)
    .digest('hex')
    .toUpperCase();

  log('签名', '签名结果: ' + sign);
  return sign;
}

// ========== 构建请求参数 ==========
function buildParams(method, bizParams) {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const timestamp = `${now.getUTCFullYear()}-${pad(now.getUTCMonth()+1)}-${pad(now.getUTCDate())} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;

  const params = {
    method: method,
    app_key: APP_KEY,
    timestamp: timestamp,
    format: 'json',
    v: '1.0',
    sign_method: 'md5',
    param_json: JSON.stringify(bizParams)
  };

  // access_token 有则带上（空值不加入参数，避免影响签名）
  if (ACCESS_TOKEN) {
    params.access_token = ACCESS_TOKEN;
  }

  params.sign = generateSign(params);
  return params;
}

// ========== 调用京东API通用方法 ==========
async function callJDApi(method, bizParams, logTag) {
  const params = buildParams(method, bizParams);

  log(logTag, '请求参数', {
    method: method,
    app_key: params.app_key,
    access_token: params.access_token ? params.access_token.substring(0, 8) + '...' : '无',
    param_json: params.param_json,
    sign: params.sign
  });

  const startTime = Date.now();
  const response = await axios.get(JD_API_URL, {
    params: params,
    timeout: 10000
  });
  const duration = Date.now() - startTime;

  log(logTag, `响应耗时: ${duration}ms`);
  log(logTag, '原始返回', response.data);

  return response.data;
}

// ========== ① 搜索商品 ==========
async function searchGoods(event) {
  const { keyword, page = 1, pageSize = 20, priceMin, priceMax } = event;

  log('搜索', '开始搜索', { keyword, page, pageSize, priceMin, priceMax });

  if (!keyword) {
    return { success: false, message: '缺少搜索关键词' };
  }

  // 构建业务参数（官方文档使用 goodsReqDTO）
  const bizParams = {
    goodsReqDTO: {
      keyword: keyword,
      pageIndex: page,
      pageSize: pageSize
    }
  };
  if (priceMin) bizParams.goodsReqDTO.minPrice = priceMin * 100;
  if (priceMax) bizParams.goodsReqDTO.maxPrice = priceMax * 100;

  try {
    const result = await callJDApi('jd.union.open.goods.query', bizParams, '搜索');

    // 检查错误
    if (result.error_response) {
      const errMsg = result.error_response.zh_desc || result.error_response.error_msg || JSON.stringify(result.error_response);
      log('搜索', 'API返回错误: ' + errMsg);
      return { success: false, message: errMsg, code: result.error_response.code };
    }

    // 解析结果
    const respondKey = 'jd_union_open_goods_query_response';
    const data = result[respondKey] || result.jd_union_open_goods_query_respond;

    if (!data) {
      log('搜索', '返回数据结构未知', Object.keys(result));
      return { success: false, message: '返回数据结构未知，请检查日志' };
    }

    if (data.result && data.result.code !== '0') {
      log('搜索', '业务错误', data.result);
      return { success: false, message: data.result.message || '搜索失败' };
    }

    // 解析商品列表
    let goods = [];
    if (data.result && data.result.data) {
      try {
        const parsed = typeof data.result.data === 'string' ? JSON.parse(data.result.data) : data.result.data;
        goods = (parsed.data || []).map(function(item) {
          return formatGoodsItem(item);
        });
      } catch (parseErr) {
        log('搜索', '解析商品数据失败: ' + parseErr.message);
        // 尝试直接读取
        if (Array.isArray(data.result.data)) {
          goods = data.result.data.map(function(item) { return formatGoodsItem(item); });
        }
      }
    }

    log('搜索', `成功获取${goods.length}件商品`);
    return { success: true, data: goods };

  } catch (err) {
    log('搜索', '请求失败: ' + err.message);
    return { success: false, message: '京东API请求失败: ' + err.message };
  }
}

// ========== ② 生成推广链接 ==========
async function generatePromotionUrl(event) {
  const { skuId, materialId } = event;

  log('推广链接', '生成推广链接', { skuId, materialId, pid: PID });

  const bizParams = {
    promotionCodeReq: {
      materialId: materialId || `https://item.jd.com/${skuId}.html`,
      pid: PID,
      siteId: UNION_ID,
      chainType: 1
    }
  };

  try {
    const result = await callJDApi('jd.union.open.promotion.common.get', bizParams, '推广链接');

    if (result.error_response) {
      const errMsg = result.error_response.zh_desc || result.error_response.error_msg || JSON.stringify(result.error_response);
      log('推广链接', 'API返回错误: ' + errMsg);
      return { success: false, message: errMsg };
    }

    const respondKey = 'jd_union_open_promotion_common_get_response';
    const data = result[respondKey] || result.jd_union_open_promotion_common_get_responce;

    if (!data || !data.result) {
      log('推广链接', '返回数据结构未知', Object.keys(result));
      return { success: false, message: '返回数据结构未知，请检查日志' };
    }

    if (data.result.code !== '0') {
      log('推广链接', '业务错误', data.result);
      return { success: false, message: data.result.message || '生成链接失败' };
    }

    // 解析链接
    let clickUrl = '';
    try {
      const parsed = typeof data.result.data === 'string' ? JSON.parse(data.result.data) : data.result.data;
      clickUrl = parsed.clickURL || parsed.shortURL || '';
    } catch (e) {
      clickUrl = data.result.data || '';
    }

    log('推广链接', '生成成功: ' + clickUrl);
    return { success: true, data: clickUrl };

  } catch (err) {
    log('推广链接', '请求失败: ' + err.message);
    return { success: false, message: '京东API请求失败: ' + err.message };
  }
}

// ========== ③ 获取商品详情 ==========
async function getGoodsDetail(event) {
  const { skuId } = event;

  log('详情', '获取商品详情', { skuId });

  const bizParams = {
    goodsReq: {
      skuIds: [skuId]
    }
  };

  try {
    const result = await callJDApi('jd.union.open.goods.detail.query', bizParams, '详情');

    if (result.error_response) {
      const errMsg = result.error_response.zh_desc || result.error_response.error_msg || JSON.stringify(result.error_response);
      log('详情', 'API返回错误: ' + errMsg);
      return { success: false, message: errMsg };
    }

    const respondKey = 'jd_union_open_goods_detail_query_response';
    const data = result[respondKey] || result.jd_union_open_goods_detail_query_respond;

    if (!data || !data.result) {
      return { success: false, message: '未找到商品' };
    }

    if (data.result.code !== '0') {
      return { success: false, message: data.result.message || '获取详情失败' };
    }

    let goods = [];
    try {
      const parsed = typeof data.result.data === 'string' ? JSON.parse(data.result.data) : data.result.data;
      goods = parsed.data || [];
    } catch (e) {
      goods = Array.isArray(data.result.data) ? data.result.data : [];
    }

    if (goods.length === 0) {
      return { success: false, message: '未找到商品' };
    }

    return { success: true, data: formatGoodsItem(goods[0]) };

  } catch (err) {
    log('详情', '请求失败: ' + err.message);
    return { success: false, message: '京东API请求失败: ' + err.message };
  }
}

// ========== 格式化商品数据 ==========
function formatGoodsItem(item) {
  // 兼容不同返回格式
  const skuInfo = item.skuInfo || {};
  const baseInfo = item.baseInfo || {};
  const priceInfo = item.priceInfo || {};
  const imageInfo = item.imageInfo || {};
  const saleInfo = item.saleInfo || {};
  const commentInfo = item.commentInfo || {};

  // 图片
  let image = '';
  if (imageInfo.imageList && imageInfo.imageList.length > 0) {
    image = imageInfo.imageList[0].url;
  } else if (item.picUrl) {
    image = item.picUrl;
  } else if (skuInfo.picUrl) {
    image = skuInfo.picUrl;
  }

  // 价格（API可能返回分或元，兼容处理）
  let price = 0;
  if (priceInfo.price) {
    price = parseFloat(priceInfo.price);
    if (price > 10000) price = price / 100; // 超过1万说明是分为单位
  } else if (item.price) {
    price = parseFloat(item.price);
  } else if (skuInfo.price) {
    price = parseFloat(skuInfo.price);
  }

  // 商品名和ID
  const name = baseInfo.goodsName || item.goodsName || skuInfo.skuName || item.skuName || '未知商品';
  const skuId = baseInfo.skuId || item.skuId || skuInfo.skuId || '';

  log('格式化', `商品: ${name}, 价格: ¥${price}, SKU: ${skuId}`);

  return {
    id: skuId,
    name: name,
    price: price,
    image: image,
    sales: saleInfo.inOrderCount30Days || item.inOrderCount30Days || 0,
    comments: commentInfo.commentCount || item.commentCount || 0,
    link: `https://item.jd.com/${skuId}.html`
  };
}

// cloudfunctions/douyin-api/index.js
const cloud = require('wx-server-sdk');
const axios = require('axios');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

// 抖音开放平台API配置
const DOUYIN_API_URL = 'https://developer.toutiao.com';
const DOUYIN_API_KEY = process.env.DOUYIN_API_KEY || 'YOUR_DOUYIN_API_KEY';
const DOUYIN_APP_ID = process.env.DOUYIN_APP_ID || 'YOUR_DOUYIN_APP_ID';

exports.main = async (event, context) => {
  const { action } = event;

  try {
    switch (action) {
      case 'search':
        return await searchGoods(event);

      case 'getShopProducts':
        return await getShopProducts(event);

      default:
        return { success: false, message: '未知操作' };
    }
  } catch (err) {
    console.error('抖音API调用失败', err);
    return { success: false, message: err.message || 'API调用失败' };
  }
};

// 搜索商品（抖音商城）
async function searchGoods(event) {
  const { keyword, page = 1, pageSize = 20, priceMin, priceMax } = event;

  // 如果没有配置API，返回模拟数据
  if (DOUYIN_API_KEY === 'YOUR_DOUYIN_API_KEY') {
    return { success: true, data: getMockGoods(keyword, pageSize) };
  }

  try {
    // 抖音API的具体实现需要根据实际API文档调整
    // 这里提供框架代码
    const response = await axios.get(`${DOUYIN_API_URL}/api/search`, {
      headers: {
        'Authorization': `Bearer ${DOUYIN_API_KEY}`,
        'Content-Type': 'application/json'
      },
      params: {
        keyword,
        page,
        pageSize,
        priceMin,
        priceMax
      }
    });

    const result = response.data;

    if (result.code === 0 && result.data) {
      const goods = result.data.map(item => ({
        id: item.id,
        name: item.title,
        price: item.price,
        image: item.cover,
        link: item.product_url
      }));

      return { success: true, data: goods };
    } else {
      console.error('抖音API返回错误', result);
      return { success: false, message: result.message || '搜索失败' };
    }
  } catch (err) {
    console.error('调用抖音API失败', err);
    return { success: false, message: '搜索失败' };
  }
}

// 获取店铺商品
async function getShopProducts(event) {
  const { shopId } = event;

  if (DOUYIN_API_KEY === 'YOUR_DOUYIN_API_KEY') {
    return { success: true, data: getMockShopProducts(shopId) };
  }

  try {
    const response = await axios.get(`${DOUYIN_API_URL}/goods/shop`, {
      headers: {
        'Authorization': `Bearer ${DOUYIN_API_KEY}`
      },
      params: { shop_id: shopId }
    });

    const result = response.data;

    if (result.code === 0 && result.data) {
      return { success: true, data: result.data };
    } else {
      return { success: false, message: result.message || '获取店铺商品失败' };
    }
  } catch (err) {
    console.error('调用抖音API失败', err);
    return { success: false, message: '获取店铺商品失败' };
  }
}

// 模拟商品数据
function getMockGoods(keyword, count) {
  const mockData = [];
  const basePrice = Math.floor(Math.random() * 500) + 100;

  for (let i = 0; i < count; i++) {
    mockData.push({
      id: `douyin_mock_${i}`,
      name: `${keyword || '商品'}抖音推荐${i + 1}`,
      price: basePrice + i * 30,
      image: 'https://lf9-cdn-tos.bytecdntp.com/cdn/tiktok/goods/cover/20230315/123456.jpg',
      link: 'https://www.douyin.com/product/123456'
    });
  }

  return mockData;
}

// 模拟店铺商品
function getMockShopProducts(shopId) {
  return [
    {
      id: 'shop_mock_1',
      name: '店铺热销商品1',
      price: 199,
      image: 'https://lf9-cdn-tos.bytecdntp.com/cdn/tiktok/goods/cover/20230315/123456.jpg',
      link: 'https://www.douyin.com/product/123456'
    },
    {
      id: 'shop_mock_2',
      name: '店铺热销商品2',
      price: 299,
      image: 'https://lf9-cdn-tos.bytecdntp.com/cdn/tiktok/goods/cover/20230315/123457.jpg',
      link: 'https://www.douyin.com/product/123457'
    }
  ];
}

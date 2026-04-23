// cloudfunctions/login/index.js
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

exports.main = async (event, context) => {
  const { userInfo } = event;
  const wxContext = cloud.getWXContext();

  try {
    // 检查用户是否已存在
    const { data: existingUsers } = await db
      .collection('users')
      .where({
        openid: wxContext.OPENID
      })
      .get();

    let user;

    if (existingUsers.length > 0) {
      // 用户已存在，更新信息
      user = existingUsers[0];

      if (userInfo) {
        await db
          .collection('users')
          .doc(user._id)
          .update({
            data: {
              nickname: userInfo.nickName,
              avatar: userInfo.avatarUrl,
              updated_at: new Date()
            }
          });

        user.nickname = userInfo.nickName;
        user.avatar = userInfo.avatarUrl;
      }
    } else {
      // 新用户，创建记录
      const userData = {
        openid: wxContext.OPENID,
        nickname: userInfo ? userInfo.nickName : '',
        avatar: userInfo ? userInfo.avatarUrl : '',
        is_vip: false,
        vip_expire_at: null,
        created_at: new Date(),
        updated_at: new Date()
      };

      const { _id } = await db
        .collection('users')
        .add({
          data: userData
        });

      user = { _id, ...userData };
    }

    return {
      success: true,
      data: user
    };
  } catch (err) {
    console.error('登录失败', err);
    return {
      success: false,
      message: err.message || '登录失败'
    };
  }
};

// 生成小程序图标PNG文件
const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, '../../miniprogram/images');

// 确保目录存在
if (!fs.existsSync(imagesDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
}

// 创建简单图标的函数
function createIcon(filename, size, color, drawFn) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // 背景透明
  ctx.clearRect(0, 0, size, size);

  // 绘制图标
  drawFn(ctx, size, color);

  // 保存为PNG
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(filename, buffer);
  console.log(`✓ Created ${filename}`);
}

// 1. 首页图标（房子）
function drawHomeIcon(ctx, size, color) {
  const scale = size / 81;
  ctx.scale(scale, scale);

  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;

  // 屋顶
  ctx.beginPath();
  ctx.moveTo(10, 40);
  ctx.lineTo(40.5, 15);
  ctx.lineTo(71, 40);
  ctx.closePath();
  ctx.fill();

  // 房子主体
  ctx.fillRect(18, 40, 45, 36);

  // 门
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(33, 50, 15, 26);

  // 窗户
  ctx.beginPath();
  ctx.arc(58, 50, 5, 0, Math.PI * 2);
  ctx.fill();
}

// 2. 重要的人图标（两个人）
function drawPeopleIcon(ctx, size, color) {
  const scale = size / 81;
  ctx.scale(scale, scale);

  ctx.fillStyle = color;

  // 第一个人（左）
  ctx.beginPath();
  ctx.arc(28, 28, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(28, 58, 14, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // 第二个人（右）
  ctx.beginPath();
  ctx.arc(53, 28, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(53, 58, 14, 18, 0, 0, Math.PI * 2);
  ctx.fill();
}

// 3. 礼物图标（礼物盒）
function drawGiftIcon(ctx, size, color) {
  const scale = size / 81;
  ctx.scale(scale, scale);

  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;

  // 礼物盒
  ctx.fillRect(15, 30, 51, 40);

  // 丝带（竖）
  ctx.fillRect(37, 30, 7, 40);

  // 丝带（横）
  ctx.fillRect(15, 45, 51, 7);

  // 蝴蝶结
  ctx.beginPath();
  ctx.moveTo(40.5, 30);
  ctx.lineTo(25, 18);
  ctx.lineTo(25, 25);
  ctx.lineTo(40.5, 32);
  ctx.lineTo(56, 25);
  ctx.lineTo(56, 18);
  ctx.lineTo(40.5, 30);
  ctx.fill();
}

// 4. Logo（礼物盒 + 心）
function drawLogo(ctx, size, color) {
  const scale = size / 200;
  ctx.scale(scale, scale);

  // 背景
  const gradient = ctx.createLinearGradient(0, 0, 200, 200);
  gradient.addColorStop(0, '#FF6B9D');
  gradient.addColorStop(1, '#FF8E9E');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(100, 100, 95, 0, Math.PI * 2);
  ctx.fill();

  // 心形
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(100, 150);
  ctx.bezierCurveTo(100, 130, 70, 110, 70, 90);
  ctx.bezierCurveTo(70, 65, 85, 50, 100, 50);
  ctx.bezierCurveTo(115, 50, 130, 65, 130, 90);
  ctx.bezierCurveTo(130, 110, 100, 130, 100, 150);
  ctx.fill();

  // 文字
  ctx.font = 'bold 28px Arial';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('送礼助手', 100, 175);
}

// 5. 默认头像
function drawDefaultAvatar(ctx, size, color) {
  const scale = size / 100;
  ctx.scale(scale, scale);

  // 背景
  const gradient = ctx.createLinearGradient(0, 0, 100, 100);
  gradient.addColorStop(0, '#FF6B9D');
  gradient.addColorStop(1, '#FFB6C1');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(50, 50, 48, 0, Math.PI * 2);
  ctx.fill();

  // 人物轮廓
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(50, 38, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(50, 75, 25, 30, 0, 0, Math.PI * 2);
  ctx.fill();
}

// 生成所有图标
console.log('开始生成图标...\n');

// 1. 首页图标
createIcon(
  path.join(imagesDir, 'tab-home.png'),
  81,
  '#999999',
  drawHomeIcon
);

createIcon(
  path.join(imagesDir, 'tab-home-active.png'),
  81,
  '#FF6B9D',
  drawHomeIcon
);

// 2. 重要的人图标
createIcon(
  path.join(imagesDir, 'tab-people.png'),
  81,
  '#999999',
  drawPeopleIcon
);

createIcon(
  path.join(imagesDir, 'tab-people-active.png'),
  81,
  '#FF6B9D',
  drawPeopleIcon
);

// 3. 礼物图标
createIcon(
  path.join(imagesDir, 'tab-gift.png'),
  81,
  '#999999',
  drawGiftIcon
);

createIcon(
  path.join(imagesDir, 'tab-gift-active.png'),
  81,
  '#FF6B9D',
  drawGiftIcon
);

// 4. Logo
createIcon(
  path.join(imagesDir, 'logo.png'),
  200,
  '#FF6B9D',
  drawLogo
);

// 5. 默认头像
createIcon(
  path.join(imagesDir, 'default-avatar.png'),
  100,
  '#FF6B9D',
  drawDefaultAvatar
);

console.log('\n✓ 所有图标生成完成！');

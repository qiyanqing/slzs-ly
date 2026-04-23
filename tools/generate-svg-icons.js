// 生成简单图标的base64 PNG
// 使用纯JS生成PNG数据（不依赖canvas库）

const fs = require('fs');
const path = require('path');

// 获取绝对路径
const toolsDir = path.resolve(__dirname);
const imagesDir = path.join(toolsDir, '../miniprogram/images');

// 确保目录存在
if (!fs.existsSync(imagesDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
}

// 简单的1位PNG生成器
function createSimplePNG(width, height, color) {
  // 简化版：生成一个纯色的PNG
  const PNG = width;
  const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // PNG头块
  const header = Buffer.alloc(13);
  header.writeUInt32BE(13, 0); // chunk length
  header.write('IHDR', 4); // chunk type
  header.writeUInt32BE(width, 8);
  header.writeUInt32BE(height, 12);
  header.writeUInt8(8, 16); // bit depth
  header.writeUInt8(2, 17); // color type (RGB)
  header.writeUInt8(0, 18); // compression
  header.writeUInt8(0, 19); // filter
  header.writeUInt8(0, 20); // interlace
  header.writeUInt32BE(0x6e1a4ef6, 21); // CRC

  return Buffer.concat([PNG_SIGNATURE, header]);
}

// 由于PNG编码比较复杂，我们使用一个更简单的方法：
// 创建SVG并建议用户在线转换

function createSVG(filename, size, content) {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
${content}
</svg>`;

  const filepath = path.join(imagesDir, filename);
  fs.writeFileSync(filepath, svg);
  console.log(`✓ Created ${filename}`);
}

// 1. 首页图标（房子）
function createHomeIcon(active = false) {
  const color = active ? '#FF6B9D' : '#999999';
  const filename = active ? 'tab-home-active.svg' : 'tab-home.svg';

  createSVG(filename, 81, `
  <path d="M40.5 18 L10 43 H15 V65 H65 V43 H70 Z M25 43 V55 H35 V43 Z M45 43 V55 H55 V43 Z"
        fill="${color}" stroke="${color}" stroke-width="2"/>
`);
}

// 2. 重要的人图标（两个人）
function createPeopleIcon(active = false) {
  const color = active ? '#FF6B9D' : '#999999';
  const filename = active ? 'tab-people-active.svg' : 'tab-people.svg';

  createSVG(filename, 81, `
  <circle cx="28" cy="25" r="11" fill="${color}"/>
  <ellipse cx="28" cy="56" rx="13" ry="17" fill="${color}"/>
  <circle cx="53" cy="25" r="11" fill="${color}"/>
  <ellipse cx="53" cy="56" rx="13" ry="17" fill="${color}"/>
`);
}

// 3. 礼物图标（礼物盒）
function createGiftIcon(active = false) {
  const color = active ? '#FF6B9D' : '#999999';
  const filename = active ? 'tab-gift-active.svg' : 'tab-gift.svg';

  createSVG(filename, 81, `
  <rect x="15" y="28" width="51" height="40" fill="${color}"/>
  <rect x="38" y="28" width="5" height="40" fill="white"/>
  <rect x="15" y="43" width="51" height="5" fill="white"/>
  <path d="M40.5 28 L25 16 L25 23 L40.5 30 L56 23 L56 16 Z" fill="${color}"/>
`);
}

// 4. Logo
function createLogo() {
  createSVG('logo.svg', 200, `
  <defs>
    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#FF6B9D;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#FF8E9E;stop-opacity:1" />
    </linearGradient>
  </defs>
  <circle cx="100" cy="100" r="95" fill="url(#grad1)"/>
  <path d="M100 155 C100 135 65 110 65 85 C65 60 80 45 100 45 C120 45 135 60 135 85 C135 110 100 135 100 155" fill="white"/>
  <text x="100" y="180" font-family="Arial" font-size="28" font-weight="bold" text-anchor="middle" fill="white">送礼助手</text>
`);
}

// 5. 默认头像
function createDefaultAvatar() {
  createSVG('default-avatar.svg', 100, `
  <defs>
    <linearGradient id="grad2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#FF6B9D;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#FFB6C1;stop-opacity:1" />
    </linearGradient>
  </defs>
  <circle cx="50" cy="50" r="48" fill="url(#grad2)"/>
  <circle cx="50" cy="38" r="18" fill="white"/>
  <ellipse cx="50" cy="75" rx="25" ry="30" fill="white"/>
`);
}

// 生成所有图标
console.log('开始生成图标（SVG格式）...\n');

createHomeIcon(false);
createHomeIcon(true);
createPeopleIcon(false);
createPeopleIcon(true);
createGiftIcon(false);
createGiftIcon(true);
createLogo();
createDefaultAvatar();

console.log('\n✓ 所有图标生成完成！');
console.log('\n注意：微信小程序需要PNG格式。');
console.log('建议：');
console.log('1. 访问 https://svg2png.com/ 在线转换SVG为PNG');
console.log('2. 或者使用以下命令（需安装Inkscape）：');
console.log('   for file in images/*.svg; do inkscape "$file" --export-type=png --export-filename="${file%.svg}.png"; done');
console.log('\n转换后，请删除SVG文件，保留PNG文件。');

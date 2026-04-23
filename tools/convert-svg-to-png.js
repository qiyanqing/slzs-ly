// 使用sharp库将SVG转换为PNG
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

// 获取绝对路径
const toolsDir = path.resolve(__dirname);
const imagesDir = path.join(toolsDir, '../miniprogram/images');

async function convertSVGToPNG(svgFilename, pngFilename) {
  const svgPath = path.join(imagesDir, svgFilename);
  const pngPath = path.join(imagesDir, pngFilename);

  try {
    await sharp(svgPath)
      .resize(81, 81) // 调整大小
      .png()
      .toFile(pngPath);
    console.log(`✓ Created ${pngFilename}`);
  } catch (error) {
    console.error(`✗ Failed to convert ${svgFilename}:`, error.message);
  }
}

async function convertLogo() {
  const svgPath = path.join(imagesDir, 'logo.svg');
  const pngPath = path.join(imagesDir, 'logo.png');

  try {
    await sharp(svgPath)
      .resize(200, 200)
      .png()
      .toFile(pngPath);
    console.log(`✓ Created logo.png`);
  } catch (error) {
    console.error(`✗ Failed to convert logo.svg:`, error.message);
  }
}

async function convertAvatar() {
  const svgPath = path.join(imagesDir, 'default-avatar.svg');
  const pngPath = path.join(imagesDir, 'default-avatar.png');

  try {
    await sharp(svgPath)
      .resize(100, 100)
      .png()
      .toFile(pngPath);
    console.log(`✓ Created default-avatar.png`);
  } catch (error) {
    console.error(`✗ Failed to convert default-avatar.svg:`, error.message);
  }
}

async function main() {
  console.log('开始转换SVG为PNG...\n');

  // 转换tab图标
  await convertSVGToPNG('tab-home.svg', 'tab-home.png');
  await convertSVGToPNG('tab-home-active.svg', 'tab-home-active.png');
  await convertSVGToPNG('tab-people.svg', 'tab-people.png');
  await convertSVGToPNG('tab-people-active.svg', 'tab-people-active.png');
  await convertSVGToPNG('tab-gift.svg', 'tab-gift.png');
  await convertSVGToPNG('tab-gift-active.svg', 'tab-gift-active.png');

  // 转换logo和头像
  await convertLogo();
  await convertAvatar();

  console.log('\n✓ 所有图标转换完成！');
}

main().catch(console.error);

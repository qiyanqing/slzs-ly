// pages/crop-image/crop-image.js
Page({
  data: {
    imagePath: '',
    rotation: 0
  },

  onLoad(options) {
    const imagePath = decodeURIComponent(options.path || '');
    this.setData({ imagePath });
    // 延迟初始化，确保 DOM 已渲染
    setTimeout(() => {
      this.initCanvas(imagePath);
    }, 100);
  },

  canvas: null,
  ctx: null,
  image: null,
  imageInfo: null,

  // 图片变换参数
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  minScale: 0.1,
  maxScale: 10,

  // 触摸参数
  lastTouches: [],
  lastDistance: 0,
  lastCenter: { x: 0, y: 0 },

  /**
   * 初始化画布
   */
  async initCanvas(imagePath) {
    try {
      // 获取 canvas 节点
      const query = wx.createSelectorQuery();
      query.select('#cropCanvas')
        .fields({ node: true, size: true })
        .exec(async (res) => {
          if (!res[0]) {
            wx.showToast({ title: '画布初始化失败', icon: 'none' });
            return;
          }

          this.canvas = res[0].node;
          this.ctx = this.canvas.getContext('2d');

          // 设置画布大小
          const dpr = wx.getSystemInfoSync().pixelRatio;
          const { width, height } = res[0];
          this.canvas.width = width * dpr;
          this.canvas.height = height * dpr;
          this.ctx.scale(dpr, dpr);

          // 加载图片
          await this.loadImage(imagePath);
        });
    } catch (err) {
      console.error('初始化失败', err);
      wx.showToast({ title: '初始化失败', icon: 'none' });
    }
  },

  /**
   * 加载图片
   */
  async loadImage(imagePath) {
    try {
      const img = this.canvas.createImage();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = imagePath;
      });

      this.image = img;
      this.imageInfo = {
        width: img.width,
        height: img.height
      };

      // 计算初始缩放和位置
      this.resetImage();
      this.draw();
    } catch (err) {
      console.error('加载图片失败', err);
      wx.showToast({ title: '加载图片失败', icon: 'none' });
    }
  },

  /**
   * 重置图片位置和缩放
   */
  resetImage() {
    if (!this.imageInfo || !this.canvas) return;

    const sysInfo = wx.getSystemInfoSync();
    const canvasW = this.canvas.width / sysInfo.pixelRatio;
    const canvasH = this.canvas.height / sysInfo.pixelRatio;
    const { width: imgW, height: imgH } = this.imageInfo;

    // rpx 转 px：屏幕宽度 / 750
    const rpxToPx = sysInfo.screenWidth / 750;

    // 考虑旋转
    const rotation = this.data.rotation;
    const actualImgW = rotation % 180 === 0 ? imgW : imgH;
    const actualImgH = rotation % 180 === 0 ? imgH : imgW;

    // 裁剪框大小（500rpx）
    const cropSize = 500 * rpxToPx;

    // 计算缩放：让图片覆盖裁剪框
    const scaleW = cropSize / actualImgW;
    const scaleH = cropSize / actualImgH;
    this.scale = Math.max(scaleW, scaleH) * 1.5;
    this.minScale = this.scale * 0.3;
    this.maxScale = this.scale * 10;

    // 居中显示（考虑裁剪框在中间偏上80rpx）
    const offsetY = 80 * rpxToPx;
    this.offsetX = (canvasW - actualImgW * this.scale) / 2;
    this.offsetY = (canvasH - actualImgH * this.scale) / 2 - offsetY;

    this.draw();
  },

  /**
   * 绘制画布
   */
  draw() {
    if (!this.ctx || !this.image || !this.canvas) return;

    const sysInfo = wx.getSystemInfoSync();
    const canvasW = this.canvas.width / sysInfo.pixelRatio;
    const canvasH = this.canvas.height / sysInfo.pixelRatio;

    this.ctx.clearRect(0, 0, canvasW, canvasH);

    this.ctx.save();

    // 移到画布中心
    const centerX = canvasW / 2;
    const centerY = canvasH / 2;

    this.ctx.translate(centerX, centerY);
    this.ctx.rotate((this.data.rotation * Math.PI) / 180);
    this.ctx.translate(-centerX, -centerY);

    // 绘制图片
    this.ctx.drawImage(
      this.image,
      this.offsetX,
      this.offsetY,
      this.imageInfo.width * this.scale,
      this.imageInfo.height * this.scale
    );

    this.ctx.restore();
  },

  /**
   * 触摸开始
   */
  onTouchStart(e) {
    if (e.touches.length === 1) {
      this.lastTouches = [e.touches[0]];
    } else if (e.touches.length === 2) {
      this.lastTouches = [e.touches[0], e.touches[1]];
      this.lastDistance = this.getDistance(e.touches[0], e.touches[1]);
      this.lastCenter = this.getCenter(e.touches[0], e.touches[1]);
    }
  },

  /**
   * 触摸移动
   */
  onTouchMove(e) {
    if (e.touches.length === 1 && this.lastTouches.length === 1) {
      // 单指拖动
      const dx = e.touches[0].x - this.lastTouches[0].x;
      const dy = e.touches[0].y - this.lastTouches[0].y;

      this.offsetX += dx;
      this.offsetY += dy;

      this.lastTouches = [e.touches[0]];
      this.draw();
    } else if (e.touches.length === 2) {
      // 双指缩放
      const currentDistance = this.getDistance(e.touches[0], e.touches[1]);
      const scale = currentDistance / this.lastDistance;

      this.scale *= scale;
      this.scale = Math.max(this.minScale, Math.min(this.maxScale, this.scale));

      // 同时也移动
      const currentCenter = this.getCenter(e.touches[0], e.touches[1]);
      const dx = currentCenter.x - this.lastCenter.x;
      const dy = currentCenter.y - this.lastCenter.y;

      this.offsetX += dx;
      this.offsetY += dy;

      this.lastDistance = currentDistance;
      this.lastCenter = currentCenter;
      this.lastTouches = [e.touches[0], e.touches[1]];
      this.draw();
    }
  },

  /**
   * 触摸结束
   */
  onTouchEnd(e) {
    if (e.touches.length === 0) {
      this.lastTouches = [];
      this.lastDistance = 0;
    } else if (e.touches.length === 1) {
      this.lastTouches = [e.touches[0]];
      this.lastDistance = 0;
    }
  },

  /**
   * 计算两点距离
   */
  getDistance(touch1, touch2) {
    const dx = touch1.x - touch2.x;
    const dy = touch1.y - touch2.y;
    return Math.sqrt(dx * dx + dy * dy);
  },

  /**
   * 计算两点中心
   */
  getCenter(touch1, touch2) {
    return {
      x: (touch1.x + touch2.x) / 2,
      y: (touch1.y + touch2.y) / 2
    };
  },

  /**
   * 旋转
   */
  onRotate() {
    const rotation = (this.data.rotation + 90) % 360;
    this.setData({ rotation });
    this.resetImage();
  },

  /**
   * 重置
   */
  onReset() {
    this.setData({ rotation: 0 });
    this.resetImage();
  },

  /**
   * 取消
   */
  onCancel() {
    wx.navigateBack();
  },

  /**
   * 确认裁剪
   */
  async onConfirm() {
    wx.showLoading({ title: '处理中...' });

    try {
      const sysInfo = wx.getSystemInfoSync();
      const dpr = sysInfo.pixelRatio;
      const canvasW = this.canvas.width / dpr;
      const canvasH = this.canvas.height / dpr;

      // rpx 转 px：屏幕宽度 / 750
      const rpxToPx = sysInfo.screenWidth / 750;

      // 裁剪区域（500rpx），在中间偏上80rpx
      const cropSize = 500 * rpxToPx;
      const offsetY = 80 * rpxToPx;
      const cropX = (canvasW - cropSize) / 2;
      const cropY = (canvasH / 2) - (cropSize / 2) - offsetY;

      // 创建临时画布
      const tempCanvas = wx.createOffscreenCanvas({
        type: '2d',
        width: cropSize * dpr,
        height: cropSize * dpr
      });

      const tempCtx = tempCanvas.getContext('2d');
      tempCtx.scale(dpr, dpr);

      // 绘制裁剪区域
      tempCtx.save();
      tempCtx.translate(cropSize / 2, cropSize / 2);
      tempCtx.rotate((this.data.rotation * Math.PI) / 180);
      tempCtx.translate(-cropSize / 2, -cropSize / 2);

      // 计算源图片在裁剪框中的位置
      const srcX = (cropX - this.offsetX) / this.scale;
      const srcY = (cropY - this.offsetY) / this.scale;
      const srcW = cropSize / this.scale;
      const srcH = cropSize / this.scale;

      tempCtx.drawImage(
        this.image,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        cropSize,
        cropSize
      );

      tempCtx.restore();

      // 导出为临时文件
      const tempFilePath = await new Promise((resolve) => {
        wx.canvasToTempFilePath({
          canvas: tempCanvas,
          x: 0,
          y: 0,
          width: cropSize * dpr,
          height: cropSize * dpr,
          destWidth: cropSize,
          destHeight: cropSize,
          fileType: 'jpg',
          quality: 0.85,
          success: (res) => resolve(res.tempFilePath),
          fail: (err) => {
            console.error('导出失败', err);
            resolve(null);
          }
        });
      });

      if (!tempFilePath) {
        throw new Error('导出图片失败');
      }

      wx.hideLoading();

      // 返回上一页
      const pages = getCurrentPages();
      const prevPage = pages[pages.length - 2];
      if (prevPage && prevPage.onCroppedImage) {
        prevPage.onCroppedImage(tempFilePath);
      }

      wx.navigateBack();
    } catch (err) {
      console.error('裁剪失败', err);
      wx.hideLoading();
      wx.showToast({ title: '裁剪失败', icon: 'none' });
    }
  }
});

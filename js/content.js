/* 交互配置：与版式、样式分离。改视频时间轴、深度计或滚动参数只动这里。 */
window.SITE_CONFIG = {
  /* 海洋视频总时长基准（秒）：日落 0 → 白天水下 8.0 → 夜晚冷蓝水下 12.8 → 月夜海面 17.6 */
  baseDuration: 17.6,
  /* 每个区块顶部对应的视频关键帧时间（秒） */
  keyframes: [0, 8.0, 12.8, 17.6],
  /* 到下一区块的过渡占一个视口高度的比例：区块前段停在本帧，后段才过渡到下一帧 */
  transitionRatio: 0.72,
  /* 相邻两次 seek 的最小时间差（秒），小于它视为同一帧不重复 seek */
  seekEpsilon: 0.025,
  /* 四个区块：深度计读数与分层名称（叙事用，不声称真实水深） */
  sections: [
    { id: 'home',    depth: 0,   zone: '海平面',   zoneEn: 'Sea Level' },
    { id: 'about',   depth: 12,  zone: '日光浅层', zoneEn: 'Sunlit Zone' },
    { id: 'works',   depth: 120, zone: '冷蓝夜水', zoneEn: 'Night Water' },
    { id: 'contact', depth: 0,   zone: '月夜海面', zoneEn: 'Moonlit Surface' }
  ],
  video: 'assets/ocean_scrub.mp4',
  audio: 'assets/ambient.mp3',
  resume: 'assets/简历_邱泽煌_AI应用实施通用版.pdf'
};

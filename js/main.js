/* 邱泽煌 · 个人求职网站 —— 交互引擎（策略 p1：全页视频擦洗）
   原生滚动不被劫持；scroll / resize 用 passive 监听 + requestAnimationFrame 节流；
   滚动位置 → 视频关键帧时间，只改 HTMLMediaElement.currentTime，不做自动播放。 */
(function () {
  'use strict';
  var cfg = window.SITE_CONFIG || {};
  var doc = document.documentElement;
  var video = document.getElementById('oceanVideo');
  var audio = document.getElementById('ambient');
  var nav = document.getElementById('nav');
  var musicBtn = document.getElementById('musicBtn');
  var cue = document.getElementById('cue');
  var hud = document.getElementById('hud');
  var bar = document.getElementById('progressBar');
  var rulerMark = document.getElementById('rulerMark');
  var depthVal = document.getElementById('depthVal');
  var zoneName = document.getElementById('zoneName');
  var zoneEn = document.getElementById('zoneEn');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav .links a'));
  var sections = (cfg.sections || []).map(function (s) { return document.getElementById(s.id); }).filter(Boolean);
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /* 测试/验收用统计：seeked 延迟与 LCP */
  var stats = { seeks: [], lcp: null, mode: 'p1', frames: [] };
  window.__stats = stats;
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) { stats.lcp = e.startTime; });
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (e) { /* 旧浏览器无 LCP 观测，忽略 */ }

  var tops = [];
  var total = 1;
  var videoDur = cfg.baseDuration || 17.6;
  var scale = 1;
  var lastTarget = -1;
  var pendingSeekAt = 0;
  var activeIdx = -1;

  function measure() {
    tops = sections.map(function (s) { return Math.round(s.getBoundingClientRect().top + window.scrollY); });
    total = Math.max(1, doc.scrollHeight - window.innerHeight);
  }

  /* 滚动位置 → 视频时间：每个区块前段停在本区块关键帧，后段过渡到下一帧 */
  function timeFor(y) {
    var keys = cfg.keyframes;
    if (!tops.length) return 0;
    if (y <= tops[0]) return 0;
    for (var i = 0; i < tops.length - 1; i++) {
      if (y < tops[i + 1]) {
        var gap = Math.max(1, tops[i + 1] - tops[i]);
        var span = Math.min(gap, Math.max(240, window.innerHeight * (cfg.transitionRatio || 0.72)));
        var start = tops[i + 1] - span;
        if (y <= start) return keys[i] * scale;
        var k = (y - start) / span;
        return (keys[i] + (keys[i + 1] - keys[i]) * k) * scale;
      }
    }
    return keys[keys.length - 1] * scale;
  }

  function seek(t) {
    if (!video || video.readyState < 1) return;
    var target = Math.max(0, Math.min(videoDur - 0.04, t));
    if (Math.abs(target - lastTarget) < (cfg.seekEpsilon || 0.025)) return;
    lastTarget = target;
    pendingSeekAt = performance.now();
    video.currentTime = target;
  }

  if (video) {
    video.addEventListener('seeked', function () {
      if (pendingSeekAt) { stats.seeks.push(performance.now() - pendingSeekAt); pendingSeekAt = 0; }
    });
    video.addEventListener('loadedmetadata', function () {
      if (isFinite(video.duration) && video.duration > 0) {
        videoDur = video.duration;
        scale = videoDur / (cfg.baseDuration || 17.6);
      }
      measure();
      requestTick(true);
    });
    video.addEventListener('error', function () { /* 视频不可用时保留 poster，不影响文字阅读 */ });
  }

  var ticking = false;
  var force = false;
  function requestTick(isForce) {
    if (isForce) force = true;
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var f = force; force = false;
      onFrame(f);
    });
  }

  function onFrame(isForce) {
    var y = Math.max(0, window.scrollY || window.pageYOffset || 0);
    var p = Math.max(0, Math.min(1, y / total));

    /* 当前区块：深度计、导航高亮 */
    var idx = 0;
    for (var i = 0; i < tops.length; i++) {
      if (y >= tops[i] - window.innerHeight * 0.5) idx = i;
    }
    if (idx !== activeIdx || isForce) {
      activeIdx = idx;
      var s = (cfg.sections || [])[idx];
      if (s) {
        if (depthVal) depthVal.textContent = String(s.depth);
        if (zoneName) zoneName.textContent = s.zone;
        if (zoneEn) zoneEn.textContent = s.zoneEn;
        navLinks.forEach(function (a) {
          a.classList.toggle('active', a.getAttribute('href') === '#' + s.id);
        });
      }
    }

    /* 顶部导航底色、滚动提示、进度线、刻度尺 */
    if (nav) nav.classList.toggle('scrolled', y > 40);
    var showHud = (idx === 0 || idx === sections.length - 1) && !(window.innerWidth <= 760 && idx === sections.length - 1);
    if (hud) hud.classList.toggle('hide', !showHud);
    if (cue) cue.classList.toggle('hide', y > window.innerHeight * 0.28);
    if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (rulerMark) rulerMark.style.top = (p * 100).toFixed(2) + '%';

    /* 视频擦洗（系统开启减弱动态效果时不做） */
    if (!reduce.matches) seek(timeFor(y));
  }

  window.addEventListener('scroll', function () { requestTick(false); }, { passive: true });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { measure(); requestTick(true); }, 120);
  }, { passive: true });
  window.addEventListener('load', function () { measure(); requestTick(true); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { measure(); requestTick(true); }, 250); });

  /* iOS / 应用内 WebView：首次触摸时先 play 再 pause，解锁后续 currentTime 擦洗 */
  var unlocked = false;
  function unlock() {
    if (unlocked || !video || reduce.matches) return;
    unlocked = true;
    try {
      var pr = video.play();
      if (pr && typeof pr.then === 'function') {
        pr.then(function () { if (!reduce.matches) video.pause(); }).catch(function () {});
      }
    } catch (e) { /* 忽略 */ }
  }
  window.addEventListener('touchstart', unlock, { once: true, passive: true });
  window.addEventListener('pointerdown', unlock, { once: true });

  /* 音乐开关：默认关闭，点击才播放（也符合 iOS / WebView 的自动播放限制） */
  if (musicBtn && audio) {
    audio.volume = 0.85;
    musicBtn.addEventListener('click', function () {
      var on = musicBtn.getAttribute('aria-pressed') !== 'true';
      if (on) {
        var pr = audio.play();
        if (pr && typeof pr.catch === 'function') pr.catch(function () {});
      } else {
        audio.pause();
      }
      musicBtn.setAttribute('aria-pressed', String(on));
      musicBtn.setAttribute('aria-label', on ? '关闭背景音乐' : '开启背景音乐');
      musicBtn.classList.toggle('on', on);
    });
  }

  /* 入场动效：IntersectionObserver；减弱动态效果时直接全部显示 */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (reduce.matches || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* 文件夹卡片 → 对应作品卡片高亮 */
  Array.prototype.slice.call(document.querySelectorAll('[data-goto]')).forEach(function (a) {
    a.addEventListener('click', function () {
      var t = document.querySelector(a.getAttribute('data-goto'));
      if (!t) return;
      t.classList.remove('flash');
      void t.offsetWidth;
      t.classList.add('flash');
      setTimeout(function () { t.classList.remove('flash'); }, 1800);
    });
  });

  /* 系统动态偏好变化时同步 */
  if (reduce.addEventListener) {
    reduce.addEventListener('change', function () {
      if (reduce.matches) {
        reveals.forEach(function (el) { el.classList.add('in'); });
        if (video) { try { video.pause(); } catch (e) {} }
      } else {
        lastTarget = -1;
        requestTick(true);
      }
    });
  }

  measure();
  requestTick(true);
})();

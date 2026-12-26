/* 声音没有启动时的提示（音程听力训练原版第 1、2 课与 V2.1 全部课共用）
   iPad / iPhone 浏览器的声音输出偶尔会卡死：页面显示在播放，实际没有声音，刷新也不一定恢复。
   SoundNotice.show() / hide()
   SoundNotice.play(audio) → 播放一个 <audio>，播放失败或 5 秒后仍没有开始时显示提示 */
(function (root) {
  'use strict';
  const TEXT = '声音没有启动。请再点一次播放；如果还是没有声音，请完全关闭浏览器后重新打开。';
  const WAIT_MS = 5000;
  let box = null;

  function show() {
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:1000;'
        + 'max-width:480px;margin:0 auto;padding:12px 16px;border-radius:12px;'
        + 'background:#20252b;color:#fff;border:1px solid #59636e;font-size:14px;line-height:1.6';
      document.body.append(box);
    }
    box.textContent = TEXT;
    box.hidden = false;
  }

  function hide() {
    if (box) box.hidden = true;
  }

  function play(audio) {
    audio.addEventListener('timeupdate', () => { if (audio.currentTime > 0) hide(); });
    const started = audio.play();
    // AbortError：还没开始就换题或停止，不算失败
    if (started) started.catch(error => { if (error.name !== 'AbortError') show(); });
    setTimeout(() => { if (!audio.paused && audio.currentTime === 0) show(); }, WAIT_MS);
  }

  root.SoundNotice = Object.freeze({ show, hide, play });
})(window);

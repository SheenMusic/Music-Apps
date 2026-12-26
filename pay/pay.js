/* 给老师付费, step by step. Each step is a layer that blurs the one before:
     item → (超时费: minutes / 其他: what it is for) → Alipay or WeChat → QR code, or the jump into Alipay.

   Choosing the payment method records time, item, amount and method in the Google Sheet, sheet 「付费记录」
   (kind 'payment'). It never holds up paying, and it shows the intention to pay: whether the money has
   arrived is checked by hand. The page is not linked from the public site: only people who are sent /pay/ use it.

   - Computer: both show a QR code to scan.
   - Phone: Alipay opens the app through its link; WeChat shows the QR code with a save button.
   - Inside WeChat: Alipay links are blocked there, so Alipay shows its QR code to save instead.
   Same QR codes and Alipay link as /scores/checkout-dialog.js: change them in both places. */
(() => {
  'use strict';
  const agent = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(agent) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(agent));
  const isMobile = isIOS || /Android/i.test(agent);
  const inWechat = /MicroMessenger/i.test(agent);
  const MINUTE_PRICE = 7;
  const METHODS = {
    alipay:{name:'支付宝', image:'/scores/assets/payment/alipay.jpg', file:'支付宝收款码.jpg'},
    wechat:{name:'微信', image:'/scores/assets/payment/wechat-pay.jpg', file:'微信收款码.jpg'}
  };
  const $ = id => document.getElementById(id);
  const yuan = amount => amount ? `¥${Number(amount).toLocaleString('en-US')}` : '';
  let choice = {item:'', amount:''}, method, shareFile = null, lastRecord = '';

  /* Layers: a stack, the newest on top. Everything beneath the top one is inert. */
  const main = $('payMain'), stack = [];
  function settle(){
    const pages = [main, ...stack.map(entry => entry.layer)];
    pages.forEach((page, index) => {
      page.classList.toggle('is-under', index < pages.length - 1);
      page.inert = index < pages.length - 1;
    });
    document.querySelector('header').inert = stack.length > 0;
    document.documentElement.style.overflow = stack.length ? 'hidden' : '';
  }
  function openLayer(id, focus){
    const layer = $(id);
    if (stack.some(entry => entry.layer === layer)) return;
    clearTimeout(layer.closing);
    stack.push({layer, opener:document.activeElement});
    layer.hidden = false;
    layer.style.zIndex = 50 + stack.length;
    layer.scrollTop = 0;
    layer.offsetWidth;   // Start from the closed look, so the change to .is-open is animated.
    layer.classList.add('is-open');
    settle();
    (focus || layer.querySelector('.pay-panel')).focus({preventScroll:true});
  }
  function closeLayer(){
    const entry = stack.pop();
    if (!entry) return;
    entry.layer.classList.remove('is-open');
    entry.layer.inert = true;
    entry.layer.closing = setTimeout(() => { entry.layer.hidden = true; }, 340);
    settle();
    entry.opener?.focus({preventScroll:true});
  }
  for (const layer of document.querySelectorAll('.pay-layer')) {
    layer.addEventListener('click', event => {
      if (event.target === layer || event.target.closest('.pay-back')) closeLayer();
    });
  }
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeLayer(); });

  /* Step 1: the item. */
  for (const button of document.querySelectorAll('.pay-item')) button.addEventListener('click', () => {
    const {item, amount, detail} = button.dataset;
    if (detail) openLayer(detail, detail === 'noteLayer' ? $('payNote') : null);
    else chooseMethod(item, amount);
  });

  /* 超时费: the minutes, tapped or typed. */
  const minutes = $('payMinutes'), note = $('payNote');
  const nextOf = input => input.form.querySelector('.pay-next');
  const minuteCount = () => {
    const count = Number(minutes.value);
    return Number.isInteger(count) && count >= 1 && count <= 999 ? count : 0;
  };
  function syncMinutes(){
    const count = minuteCount();
    for (const chip of document.querySelectorAll('[data-minutes]')) chip.setAttribute('aria-pressed', String(Number(chip.dataset.minutes) === count));
    nextOf(minutes).disabled = !count;
    nextOf(minutes).textContent = count ? `下一步 · ${yuan(count * MINUTE_PRICE)}` : '下一步';
  }
  for (const chip of document.querySelectorAll('[data-minutes]')) chip.addEventListener('click', () => {
    minutes.value = chip.dataset.minutes;
    syncMinutes();
  });
  minutes.addEventListener('input', syncMinutes);
  minutes.form.addEventListener('submit', event => {
    event.preventDefault();
    const count = minuteCount();
    if (count) chooseMethod(`超时费（${count} 分钟）`, String(count * MINUTE_PRICE));
  });

  /* 其他: what it is for. */
  note.addEventListener('input', () => { nextOf(note).disabled = !note.value.trim(); });
  note.form.addEventListener('submit', event => {
    event.preventDefault();
    if (note.value.trim()) chooseMethod(`其他：${note.value.trim()}`, '');
  });

  /* Step 2: Alipay or WeChat. */
  function chooseMethod(item, amount){
    choice = {item, amount};
    for (const node of document.querySelectorAll('[data-show="item"]')) node.textContent = item;
    for (const node of document.querySelectorAll('[data-show="amount"]')) node.textContent = yuan(amount);
    openLayer('methodLayer');
  }
  // Going back and choosing the same again does not add another row.
  function record(id){
    const key = `${id} ${choice.item}`;
    if (key === lastRecord) return;
    lastRecord = key;
    window.orderSheet?.record({kind:'payment', ...choice, method:METHODS[id].name});
  }
  $('payAlipay').addEventListener('click', event => {
    const jump = isMobile && !inWechat;   // Then the link itself opens Alipay.
    if (!jump) event.preventDefault();
    record('alipay');
    showPayment('alipay', jump);
  });
  $('payWechat').addEventListener('click', () => { record('wechat'); showPayment('wechat', false); });

  /* Step 3: the QR code, or 「正在打开支付宝」 with a button in case the jump did not happen. */
  const action = $('payAction');
  function showPayment(id, jump){
    method = METHODS[id];
    shareFile = null;
    $('qrHeading').textContent = `${method.name}付款`;
    $('payQrFrame').hidden = jump;
    $('payQr').src = method.image;
    $('payQr').alt = `${method.name}收款二维码`;
    $('payHint').textContent = jump ? '正在打开支付宝…如果没有自动打开，请点下面的按钮。'
      : !isMobile ? `请用${method.name}扫码付款`
      : inWechat ? `长按二维码保存到相册，再打开${method.name}「扫一扫」，从相册选取。`
      : `保存后打开${method.name}「扫一扫」，从相册选取。如果按钮没有反应，请长按二维码保存。`;
    action.hidden = !isMobile || inWechat;   // WeChat's browser cannot download: long-press instead.
    action.textContent = jump ? '打开支付宝' : '保存二维码';
    action.href = jump ? $('payAlipay').href : method.image;
    if (jump) action.removeAttribute('download');
    else action.download = method.file;
    if (isIOS && !jump && !action.hidden) prepareShare(method);
    openLayer('qrLayer');
  }
  // iPhone: a plain download goes to 「文件」, where WeChat cannot find it. The share sheet offers
  // 「存储图像」, which saves to Photos. The file is fetched early, because sharing must follow the tap at once.
  async function prepareShare(chosen){
    try {
      const blob = await (await fetch(chosen.image)).blob();
      const file = new File([blob], chosen.file, {type:'image/jpeg'});
      if (method === chosen && navigator.canShare?.({files:[file]})) shareFile = file;
    } catch { /* The normal download still works. */ }
  }
  action.addEventListener('click', event => {
    if (!shareFile) return;
    event.preventDefault();
    navigator.share({files:[shareFile]}).catch(() => { /* Closed without saving. */ });
  });

  // Ready before the QR layer opens, so the code does not pop in late.
  for (const {image} of Object.values(METHODS)) new Image().src = image;
  syncMinutes();
})();

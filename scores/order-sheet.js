/* Records a score or course order in the seller's Google Sheet (Apps Script: scripts/order-sheet/Code.gs).
   The purchase dialog (checkout-dialog.js) calls it when the buyer clicks 「开始付款」, with four fields:
   product, amount, payment method and email.
   It records the intention to pay, not a confirmed payment; payment is still checked by hand.
   Orders placed on the teacher's own device (localStorage sheen.teacherDevice, set by /teacher/) carry
   teacher: true, and the sheet marks them 「测试」.
   It never blocks buying: failures are ignored, and record() settles within 8 seconds.
   Before going to Stripe, the dialogs wait for it at most 3 seconds (keepalive finishes the request). */
(() => {
  'use strict';
  // api.sheenyang.com is a Cloudflare Worker (scripts/api-relay/worker.js) that passes the data on to the
  // Apps Script unchanged: Google itself is blocked in mainland China, Cloudflare usually is not.
  const ENDPOINT = 'https://api.sheenyang.com/';

  // order: {product, amount, method, email}. Resolves true when the request went out.
  function record(order){
    try { if (localStorage.getItem('sheen.teacherDevice')) order = {...order, teacher:true}; } catch { /* Not the teacher. */ }
    // A plain-text POST needs no CORS preflight; Apps Script reads it as JSON.
    // no-cors: the reply cannot be read, but the row is written all the same.
    const request = fetch(ENDPOINT, {
      method:'POST', mode:'no-cors', keepalive:true, body:JSON.stringify(order)
    }).then(() => true, () => false);
    // The sheet takes about 1–3 seconds to answer; after 8 seconds it counts as not recorded.
    const timeout = new Promise(resolve => setTimeout(() => resolve(false), 8000));
    return Promise.race([request, timeout]);
  }

  window.orderSheet = {record};
})();

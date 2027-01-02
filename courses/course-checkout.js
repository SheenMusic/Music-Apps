/* Course checkout dialog, in Chinese, English and Japanese.

   Every course page button with data-course-checkout="<product id>" opens it.
   Step 1: 「第一次和老师上课？」
           - first time: name, email, preferred start (short courses and hour packages);
           - returning student: nothing to fill in, except a name for a single-lesson booking.
           The short-course student price is not shown publicly: the teacher sends eligible students
           the course page link with ?offer=student, and the dialog then uses that price.
           Single lessons also ask for a time zone, a first-choice time and a backup time,
           and are not paid yet: the teacher confirms the time first, then sends how to pay.
           Then the course terms (scroll to the end, then tick) and the payment method.
   Step 2: the order is recorded in the 「课程订单」 sheet (scores/order-sheet.js, kind 'course'), then
           - Alipay / WeChat Pay: the personal QR code, as on the score pages;
           - card / Apple Pay / Google Pay: Stripe (scores/stripe-checkout.js redirect()).
           Chinese, first-time students only: under the payment QR code, 「付款后，添加老师微信」 with the
           WeChat ID and a copy button; phones also get 「打开微信」, computers the WeChat QR code
           (WeChat cannot scan its own screen). Returning students already have my WeChat.
   Payment is checked by hand.

   Stripe links (USD, JPY and CNY prices) were created on 2026-12-01; see PRODUCTS below.
   Needs scores/order-sheet.js and scores/stripe-checkout.js on the page. */
(() => {
  'use strict';
  const PAY_LINK = 'https://qr.alipay.com/fkx13921kb0l57ujqpulsb8';
  const QR = {alipay:'/scores/assets/payment/alipay.jpg', wechat:'/scores/assets/payment/wechat-pay.jpg'};
  const LEGAL = '/scores/legal/';
  const WECHAT_ID = 'sheen_musicLab';
  const WECHAT_QR = '/courses/assets/wechat-contact.png';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent));

  // Short training courses share two prices: regular, and current private-lesson students.
  const SHORT = {
    regular:{cny:119, usd:16, jpy:2400, url:'https://buy.stripe.com/aFa5kEdWVdyv0FA8ab8so08'},
    student:{cny:99, usd:14, jpy:2000, url:'https://buy.stripe.com/fZu9AU5qpdyv4VQ6238so09'}
  };
  const PRODUCTS = {
    'interval-theory':{type:'course', name:{zh:'音程理论基础', en:'Interval Fundamentals', ja:'音程理論の基礎'}},
    'interval-ear-training':{type:'course', name:{zh:'音程听力训练', en:'Interval Ear Training', ja:'音程イヤートレーニング'}},
    'chord-symbols':{type:'course', name:{zh:'和弦记号用法', en:'Chord Symbols', ja:'コードネームの使い方'}},
    'private-30':{type:'lesson', name:{zh:'一对一课 · 30 分钟', en:'Private lesson · 30 minutes', ja:'個人レッスン · 30分'},
      price:{cny:260, usd:35, jpy:5500, url:'https://buy.stripe.com/bJe14of0Z7a75ZUcqr8so0a'}},
    'private-60':{type:'lesson', name:{zh:'一对一课 · 60 分钟', en:'Private lesson · 60 minutes', ja:'個人レッスン · 60分'},
      price:{cny:420, usd:58, jpy:8800, url:'https://buy.stripe.com/9B6dRa6ut0LJaga9ef8so0b'}},
    'private-120':{type:'lesson', name:{zh:'一对一课 · 120 分钟', en:'Private lesson · 120 minutes', ja:'個人レッスン · 120分'},
      price:{cny:800, usd:110, jpy:16500, url:'https://buy.stripe.com/00wbJ206551Z2NIgGH8so0c'}},
    'package-5':{type:'package', name:{zh:'一对一课时包 · 5 小时', en:'Hour package · 5 hours', ja:'レッスンパック · 5時間'},
      price:{cny:1890, usd:260, jpy:39600, url:'https://buy.stripe.com/5kQ00k7yxgKH5ZU8ab8so0d'}},
    'package-10':{type:'package', name:{zh:'一对一课时包 · 10 小时', en:'Hour package · 10 hours', ja:'レッスンパック · 10時間'},
      price:{cny:3570, usd:490, jpy:74800, url:'https://buy.stripe.com/14AfZiaKJ3XV5ZUbmn8so0e'}}
  };

  // Course terms shown in the scroll box, by product type. Drafted 2026-12-01, for the teacher to review.
  const TERMS = {
    zh:{
      course:`<h3>开课</h3><p>付款后，我会在 24 小时内联系你，确认开课日期并开通课程。</p><p>课程周期为 7 天，从开课日起计算。需要更多时间时，可以按 7 天一个周期续费，已学内容仍可访问。</p><h3>退款</h3><p>开课前可以取消并全额退款；开课后不退款。</p>`,
      package:`<h3>开始上课</h3><p>付款后，我会在 24 小时内联系你，约定第一次上课的时间。</p><p>有效期从首次上课之日起计算：5 小时课时包 6 周，10 小时课时包 3 个月。到期后未使用的时间自动作废。</p><p>每次按实际上课时间扣除，没有最低扣时。</p><h3>退款</h3><p>课时包购买后，原则上不提供退款。</p>`,
      lesson:`<h3>预约</h3><p>发送后，我会在 24 小时内确认上课时间。时间确认后，再把付款方式发给你。</p><p>按预约时长收费，提前结束不退差价。</p><h3>改期与取消</h3><p>提前 24 小时以上可免费改期或取消；不足 24 小时改期、取消或缺席，按预约时长计费。</p>`,
      legal:'销售者信息见<a href="/scores/legal/" target="_blank" rel="noopener">特定商取引法表记</a>。'
    },
    en:{
      course:`<h3>Starting the course</h3><p>After payment, I'll contact you within 24 hours to confirm your start date and open the course.</p><p>The course runs for 7 days from your start date. If you need more time, you can extend it a week at a time, and finished units stay open.</p><h3>Refunds</h3><p>You can cancel for a full refund before the course starts. Once it has started, it cannot be refunded.</p>`,
      package:`<h3>Getting started</h3><p>After payment, I'll contact you within 24 hours to arrange your first lesson.</p><p>The package is valid from the date of your first lesson: 6 weeks for 5 hours, 3 months for 10 hours. Time not used by then expires.</p><p>Each lesson is deducted by the actual time spent, with no minimum charge.</p><h3>Refunds</h3><p>As a rule, hour packages are not refundable once purchased.</p>`,
      lesson:`<h3>Booking</h3><p>I'll confirm your lesson time within 24 hours. Once the time is confirmed, I'll send you how to pay.</p><p>Lessons are charged for the time booked; finishing early does not reduce the fee.</p><h3>Rescheduling and cancellation</h3><p>You can reschedule or cancel free of charge with more than 24 hours' notice. With less notice, or if you miss the lesson, the booked time is charged.</p>`,
      legal:'Seller details: <a href="/scores/legal/" target="_blank" rel="noopener">Legal Notice</a>.'
    },
    ja:{
      course:`<h3>受講開始</h3><p>お支払い後 24 時間以内にご連絡し、開始日を確認してコースを開きます。</p><p>受講期間は開始日から 7 日間です。延長が必要な場合は 1 週間単位で延長でき、学習済みのユニットはその後も見られます。</p><h3>返金</h3><p>開始前であればキャンセル・全額返金を承ります。開始後の返金はできません。</p>`,
      package:`<h3>レッスン開始</h3><p>お支払い後 24 時間以内にご連絡し、初回レッスンの日時を決めます。</p><p>有効期限は初回レッスンの日から数えます（5時間は6週間、10時間は3か月）。期限までに使わなかった時間は失効します。</p><p>毎回、実際のレッスン時間分だけを差し引きます。最低時間はありません。</p><h3>返金</h3><p>レッスンパックは、原則として購入後の返金はできません。</p>`,
      lesson:`<h3>ご予約</h3><p>24 時間以内にレッスン日時を確認します。日時が決まったら、お支払い方法をお送りします。</p><p>予約した時間分の料金です。早く終わった場合も料金は変わりません。</p><h3>振替・キャンセル</h3><p>24時間以上前までのご連絡で、日程変更・キャンセルは無料です。24時間を切ってからの変更・キャンセル、または欠席の場合は、予約した時間分の料金が発生します。</p>`,
      legal:'販売事業者の情報：<a href="/scores/legal/" target="_blank" rel="noopener">特定商取引法に基づく表記</a>'
    }
  };

  const TEXT = {
    zh:{
      title:'确认订单', bookTitle:'预约上课时间', close:'关闭',
      firstTime:'第一次和老师上课？', yes:'是，第一次', no:'不是，上过课',
      student:'（学员优惠价）',
      name:'称呼', namePlaceholder:'怎么称呼你', email:'Email', emailNote:'用于确认开课和发送课程信息。',
      start:'期望开课时间',
      timezone:'所在时区', timezonePlaceholder:'输入城市名搜索，例如：上海、东京', timezoneNote:'已按你的设备自动填写。不对的话，清空后输入城市名选择。', first:'希望上课的时间', backup:'其他方便的时间', timeNote:'按你所在时区填写。点一下即可在日历里选择，也可以直接输入。',
      termsLabel:'购买前请确认', bookTermsLabel:'预约前请确认', termsHint:'请把上面的说明滑到底部，再勾选确认。',
      check:'我已阅读并理解以上说明', method:'付款方式',
      methods:{alipay:'支付宝', wechat:'微信', stripe:'信用卡 / Apple Pay / Google Pay'},
      next:'开始付款', book:'发送预约', busy:'请稍候…',
      hint:'填写信息、勾选说明并选择付款方式后，即可开始付款。',
      bookHint:'填写时间并勾选说明后，即可发送。',
      emailError:'请填写有效的邮箱地址。',
      received:{course:'已经收到你的报名。付款后，我会在 24 小时内联系你确认开课日期。', package:'已经收到你的订单。付款后，我会在 24 小时内联系你约第一次上课的时间。'},
      booked:'已经收到你的预约。我会在 24 小时内回复你，时间确认后再付款。',
      price:n => `¥${n} 人民币`,
      alipayHint:n => isMobile ? `请支付 ¥${n}。点下方按钮直接打开支付宝付款。` : `请用支付宝扫码支付 ¥${n}。`,
      wechatHint:n => isMobile ? `请支付 ¥${n}。微信需要先把收款码保存到相册，再用「扫一扫」从相册识别。` : `请用微信扫码支付 ¥${n}。`,
      contactTitle:'付款后，添加老师微信', contactNote:'我会通过微信发给你专属学习链接。',
      copy:'复制', copied:'已复制', openWechat:'打开微信',
      contactHint:isMobile ? '复制 ID 后打开微信，在搜索框粘贴即可添加。' : '用手机微信扫码，或搜索上面的 ID 添加。',
      openAlipay:'打开支付宝付款', saveQr:'保存收款码', saveWechat:'将二维码保存到本地，扫码后付款',
      qrAlt:{alipay:'支付宝收款二维码', wechat:'微信收款二维码'}, qrFile:{alipay:'支付宝收款码.jpg', wechat:'微信收款码.jpg'},
      back:'返回修改', help:'遇到问题？', helpLink:'请联系抖音私信 ↗', helpUrl:'https://v.douyin.com/2Kz3u1Obq9c/',
      notRecorded:url => `报名信息没能自动发送给我（可能是网络原因）。付款后，请<a href="${url}" target="_blank" rel="noopener noreferrer">在抖音私信我 ↗</a>，告诉我你的邮箱和报名的课程。`,
      notBooked:url => `预约没能发送成功（可能是网络原因）。请<a href="${url}" target="_blank" rel="noopener noreferrer">在抖音私信我 ↗</a>，告诉我你希望上课的时间。`
    },
    en:{
      title:'Your order', bookTitle:'Request a lesson time', close:'Close',
      firstTime:'Is this your first lesson with me?', yes:'Yes, first time', no:"No, I've studied with you",
      student:' (student price)',
      name:'Name', namePlaceholder:'What should I call you?', email:'Email', emailNote:'For confirming your start date and sending course details.',
      start:'Preferred start date',
      timezone:'Your time zone', timezonePlaceholder:'Type a city, e.g. London, Tokyo', timezoneNote:"Filled in from your device. If it's wrong, clear it and type your city.", first:'Preferred time', backup:'Another time that works', timeNote:'In your own time zone. Tap to pick from the calendar, or type it in.',
      termsLabel:'Before you buy', bookTermsLabel:'Before you book', termsHint:'Scroll to the end of the terms to continue.',
      check:'I have read and understood the above', method:'Pay with',
      methods:{stripe:'Card / Apple Pay / Google Pay', alipay:'Alipay', wechat:'WeChat Pay'},
      next:'Continue to payment', book:'Send request', busy:'Just a moment…',
      hint:'Fill in the fields, tick the box and choose how to pay to continue.',
      bookHint:'Choose your times and tick the box to send.',
      emailError:'Please enter a valid email address.',
      received:{course:"Thanks, your enrolment is in. Once you've paid, I'll contact you within 24 hours to confirm your start date.", package:"Thanks, your order is in. Once you've paid, I'll contact you within 24 hours to arrange your first lesson."},
      booked:"Thanks, your request is in. I'll reply within 24 hours; you pay once the time is confirmed.",
      price:(n, p) => `$${p.usd}`,
      cnyOnly:(n, p) => `Alipay and WeChat Pay accept Chinese yuan only, so please enter ${n} CNY (about $${p.usd}) in the app.`,
      alipayHint:() => isMobile ? 'Tap the button below to pay in Alipay.' : 'Scan the code with Alipay.',
      wechatHint:() => isMobile ? 'WeChat can only scan saved images: save the QR code, then tap Scan and choose it from your photos.' : 'Scan the code with WeChat.',
      openAlipay:'Open Alipay', saveQr:'Save QR code', saveWechat:'Save QR code to pay in WeChat',
      qrAlt:{alipay:'Alipay QR code', wechat:'WeChat Pay QR code'}, qrFile:{alipay:'alipay-qr.jpg', wechat:'wechat-pay-qr.jpg'},
      back:'Back', help:'Any problems? ', helpLink:'Get in touch ↗', helpUrl:'/en/#contact',
      notRecorded:url => `Your details didn't reach me (probably a network issue). After paying, please <a href="${url}" target="_blank" rel="noopener noreferrer">get in touch ↗</a> with your email and the course you chose.`,
      notBooked:url => `Your request didn't go through (probably a network issue). Please <a href="${url}" target="_blank" rel="noopener noreferrer">get in touch ↗</a> with the times that suit you.`
    },
    ja:{
      title:'ご注文内容', bookTitle:'レッスン日時のリクエスト', close:'閉じる',
      firstTime:'はじめてのレッスンですか？', yes:'はい、はじめてです', no:'いいえ、受講したことがあります',
      student:'（受講生価格）',
      name:'お名前', namePlaceholder:'呼び名で大丈夫です', email:'メールアドレス', emailNote:'開始日の確認とコースのご案内に使います。',
      start:'開始希望日',
      timezone:'お住まいのタイムゾーン', timezonePlaceholder:'都市名で検索（例：東京、上海）', timezoneNote:'お使いの端末から自動で入力しています。違う場合は消して都市名を入力してください。', first:'ご希望の日時', backup:'ほかに都合のよい日時', timeNote:'お住まいの地域の時刻でご入力ください。タップするとカレンダーから選べます。直接入力もできます。',
      termsLabel:'ご購入前にご確認ください', bookTermsLabel:'ご予約前にご確認ください', termsHint:'上の説明を最後までスクロールしてから、チェックを入れてください。',
      check:'上記の内容を確認しました', method:'お支払い方法',
      methods:{stripe:'クレジットカード / Apple Pay / Google Pay', alipay:'Alipay（支付宝）', wechat:'WeChat Pay（微信）'},
      next:'お支払いへ進む', book:'リクエストを送信', busy:'準備しています…',
      hint:'必要事項を入力し、チェックを入れてお支払い方法を選ぶと進めます。',
      bookHint:'日時を入力し、チェックを入れると送信できます。',
      emailError:'有効なメールアドレスを入力してください。',
      received:{course:'お申し込みを受け付けました。お支払い後 24 時間以内に、開始日についてご連絡します。', package:'ご注文を受け付けました。お支払い後 24 時間以内に、初回レッスンの日時についてご連絡します。'},
      booked:'リクエストを受け付けました。24 時間以内にお返事します。日時が決まってからお支払いください。',
      price:(n, p) => `¥${p.jpy.toLocaleString('ja-JP')}（税込）`,
      cnyOnly:(n, p) => `Alipay と WeChat Pay は人民元でのお支払いのみ対応しています。アプリで ${n} 元（約 ¥${p.jpy.toLocaleString('ja-JP')}）を入力してお支払いください。`,
      alipayHint:() => isMobile ? '下のボタンから Alipay を開いてお支払いください。' : 'Alipay で QR コードを読み取ってください。',
      wechatHint:() => isMobile ? 'WeChat では、QR コードを写真に保存してから「スキャン」でアルバムから読み取ってください。' : 'WeChat で QR コードを読み取ってください。',
      openAlipay:'Alipay を開く', saveQr:'QR コードを保存', saveWechat:'QR コードを保存して、読み取ってお支払い',
      qrAlt:{alipay:'Alipay の QR コード', wechat:'WeChat Pay の QR コード'}, qrFile:{alipay:'alipay-qr.jpg', wechat:'wechat-pay-qr.jpg'},
      back:'戻る', help:'お困りの場合は', helpLink:'こちらからご連絡ください ↗', helpUrl:'/ja/#contact',
      notRecorded:url => `お申し込みの情報が自動で届きませんでした（通信環境によるものと思われます）。お支払い後、<a href="${url}" target="_blank" rel="noopener noreferrer">こちらからご連絡ください ↗</a>。メールアドレスとお申し込みのコースをお知らせください。`,
      notBooked:url => `リクエストを送信できませんでした（通信環境によるものと思われます）。<a href="${url}" target="_blank" rel="noopener noreferrer">こちらから</a>ご希望の日時をお知らせください。`
    }
  };
  // Time zone picker: common cities first (searchable by city name in any of the three languages),
  // then every time zone the browser knows. The chosen text goes to the sheet as is.
  const CITIES = [
    ['Asia/Shanghai', '北京 / 上海', 'Beijing / Shanghai', '北京 / 上海'],
    ['Asia/Hong_Kong', '香港', 'Hong Kong', '香港'],
    ['Asia/Taipei', '台北', 'Taipei', '台北'],
    ['Asia/Tokyo', '东京', 'Tokyo', '東京'],
    ['Asia/Seoul', '首尔', 'Seoul', 'ソウル'],
    ['Asia/Singapore', '新加坡', 'Singapore', 'シンガポール'],
    ['Asia/Kuala_Lumpur', '吉隆坡', 'Kuala Lumpur', 'クアラルンプール'],
    ['Asia/Bangkok', '曼谷', 'Bangkok', 'バンコク'],
    ['Australia/Sydney', '悉尼', 'Sydney', 'シドニー'],
    ['Australia/Melbourne', '墨尔本', 'Melbourne', 'メルボルン'],
    ['Pacific/Auckland', '奥克兰', 'Auckland', 'オークランド'],
    ['Europe/London', '伦敦', 'London', 'ロンドン'],
    ['Europe/Paris', '巴黎', 'Paris', 'パリ'],
    ['Europe/Berlin', '柏林', 'Berlin', 'ベルリン'],
    ['America/New_York', '纽约', 'New York', 'ニューヨーク'],
    ['America/Toronto', '多伦多', 'Toronto', 'トロント'],
    ['America/Chicago', '芝加哥', 'Chicago', 'シカゴ'],
    ['America/Los_Angeles', '洛杉矶', 'Los Angeles', 'ロサンゼルス'],
    ['America/Vancouver', '温哥华', 'Vancouver', 'バンクーバー']
  ];
  function utcOffset(zone){
    try{
      const part = new Intl.DateTimeFormat('en-US', {timeZone:zone, timeZoneName:'shortOffset'}).formatToParts(new Date()).find(p => p.type === 'timeZoneName');
      return part ? part.value.replace('GMT', 'UTC').replace(/^UTC$/, 'UTC+0') : '';
    }catch{return ''}
  }
  // "东京（UTC+9）Asia/Tokyo": the city for searching, the offset to check, the zone id for the teacher.
  function zoneLabel(zone){
    const column = {zh:1, en:2, ja:3}[language];
    const city = CITIES.find(row => row[0] === zone);
    const name = city ? city[column] : zone.split('/').pop().replace(/_/g, ' ');
    return `${name}（${utcOffset(zone)}）${zone}`;
  }
  // More place names people may type (home town, province), each pointing to its time zone.
  // Shown on every page language, so a Chinese name works on the English page too.
  // All of mainland China uses Beijing time (UTC+8), including Xinjiang and Tibet.
  const PLACES = {
    'Asia/Shanghai':'北京 天津 上海 重庆 河北 石家庄 唐山 保定 山西 太原 大同 内蒙古 呼和浩特 包头 辽宁 沈阳 大连 吉林 长春 黑龙江 哈尔滨 '
      + '江苏 南京 苏州 无锡 常州 南通 扬州 徐州 浙江 杭州 宁波 温州 绍兴 嘉兴 金华 台州 安徽 合肥 芜湖 福建 福州 厦门 泉州 江西 南昌 赣州 '
      + '山东 济南 青岛 烟台 潍坊 临沂 河南 郑州 洛阳 开封 湖北 武汉 宜昌 襄阳 湖南 长沙 株洲 湘潭 岳阳 广东 广州 深圳 东莞 佛山 珠海 汕头 惠州 中山 '
      + '广西 南宁 桂林 柳州 海南 海口 三亚 四川 成都 绵阳 贵州 贵阳 遵义 云南 昆明 大理 丽江 西藏 拉萨 陕西 西安 宝鸡 甘肃 兰州 青海 西宁 '
      + '宁夏 银川 新疆 乌鲁木齐 喀什 '
      + 'Beijing Tianjin Chongqing Chengdu Guangzhou Shenzhen Hangzhou Nanjing Suzhou Wuhan Xian Changsha Zhengzhou Jinan Qingdao '
      + 'Shenyang Dalian Harbin Changchun Hefei Fuzhou Xiamen Nanchang Kunming Guiyang Nanning Haikou Lanzhou Xining Yinchuan Lhasa Urumqi Hohhot Shijiazhuang Taiyuan',
    'Asia/Hong_Kong':'香港 Hong_Kong',
    'Asia/Macau':'澳门 澳門 Macau',
    'Asia/Taipei':'台湾 台灣 台北 新北 桃园 台中 台南 高雄 新竹 Taiwan Taichung Kaohsiung Tainan',
    'Asia/Tokyo':'日本 东京 東京 大阪 京都 横滨 横浜 名古屋 神户 神戸 福冈 福岡 札幌 仙台 广岛 広島 冲绳 沖縄 那霸 那覇 千叶 千葉 埼玉 '
      + '東京都 大阪府 京都府 北海道 Japan Osaka Kyoto Yokohama Nagoya Kobe Fukuoka Sapporo Sendai Hiroshima Okinawa',
    'Asia/Seoul':'韩国 韓国 首尔 釜山 Korea Busan',
    'Asia/Singapore':'新加坡 Singapore',
    'Asia/Kuala_Lumpur':'马来西亚 吉隆坡 槟城 Malaysia Penang',
    'Asia/Bangkok':'泰国 曼谷 清迈 Thailand Chiang_Mai',
    'Australia/Sydney':'澳大利亚 澳洲 悉尼 堪培拉 Australia Canberra',
    'Australia/Melbourne':'墨尔本',
    'Australia/Brisbane':'布里斯班',
    'Australia/Perth':'珀斯',
    'Pacific/Auckland':'新西兰 奥克兰 惠灵顿 New_Zealand Wellington',
    'Europe/London':'英国 伦敦 曼彻斯特 爱丁堡 UK Manchester Edinburgh',
    'Europe/Paris':'法国 巴黎 France',
    'Europe/Berlin':'德国 柏林 慕尼黑 Germany Munich',
    'Europe/Amsterdam':'荷兰 阿姆斯特丹',
    'Europe/Rome':'意大利 罗马 米兰',
    'Europe/Madrid':'西班牙 马德里 巴塞罗那',
    'America/New_York':'美东 纽约 波士顿 华盛顿 费城 New_York Boston Washington',
    'America/Chicago':'芝加哥 休斯顿 达拉斯 Houston Dallas',
    'America/Denver':'丹佛',
    'America/Los_Angeles':'美西 洛杉矶 旧金山 西雅图 圣地亚哥 San_Francisco Seattle',
    'America/Toronto':'加拿大东部 多伦多 蒙特利尔 渥太华 Montreal Ottawa',
    'America/Vancouver':'温哥华 Vancouver'
  };
  function zoneOptions(){
    let all = [];
    try{all = Intl.supportedValuesOf('timeZone')}catch{ /* Older browsers: common cities only. */ }
    const common = CITIES.map(row => row[0]);
    const options = [...common, ...all.filter(zone => !common.includes(zone))].map(zoneLabel);
    // Each place name becomes its own option, e.g. 「成都（UTC+8）Asia/Shanghai」.
    for(const [zone, names] of Object.entries(PLACES)){
      for(const name of names.split(' ')) options.push(`${name.replace(/_/g, ' ')}（${utcOffset(zone)}）${zone}`);
    }
    return [...new Set(options)].map(text => `<option value="${escapeHTML(text)}"></option>`).join('');
  }

  const SHEET_METHOD = {alipay:'支付宝', wechat:'微信', stripe:'Stripe'};
  const SHEET_LANGUAGE = {zh:'中文页', en:'英文页', ja:'日文页'};

  let dialog, id, product, language, t, isNew, method, order, busy = false, lastFocus;
  const $ = selector => dialog.querySelector(selector);
  const escapeHTML = value => String(value).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const isLesson = () => product.type === 'lesson';
  const isStudentPrice = () => product.type === 'course' && new URLSearchParams(location.search).get('offer') === 'student';
  const price = () => product.type === 'course' ? SHORT[isStudentPrice() ? 'student' : 'regular'] : product.price;
  const methodOrder = () => language === 'zh' ? ['alipay','wechat','stripe'] : ['stripe','alipay','wechat'];
  const validEmail = value => /^\S+@\S+\.\S+$/.test(value.trim());
  const localTimeZone = () => {try{return Intl.DateTimeFormat().resolvedOptions().timeZone || ''}catch{return ''}};

  function makeOrder(){
    const d = new Date(), pad = n => String(n).padStart(2,'0'), chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let random = '';
    for(let i = 0; i < 4; i++) random += chars[Math.floor(Math.random() * chars.length)];
    return `CO-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${random}`;
  }

  function build(){
    dialog = document.createElement('dialog');
    dialog.id = 'courseDialog';dialog.className = 'purchase-dialog';
    dialog.setAttribute('aria-labelledby','courseHeading');
    document.body.append(dialog);
    dialog.addEventListener('cancel',event => {if(busy) event.preventDefault()});
    dialog.addEventListener('close',() => {document.body.style.overflow = '';lastFocus?.focus()});
    const syncViewport = () => {
      const viewport = window.visualViewport;
      dialog.style.setProperty('--checkout-height',`${viewport ? viewport.height : innerHeight}px`);
      dialog.style.setProperty('--checkout-top',`${viewport ? viewport.offsetTop : 0}px`);
    };
    window.addEventListener('resize',syncViewport);
    if(window.visualViewport){visualViewport.addEventListener('resize',syncViewport);visualViewport.addEventListener('scroll',syncViewport)}
    syncViewport();
    // Back from Stripe with the browser's back button: make the dialog usable again.
    window.addEventListener('pageshow',event => {
      if(event.persisted && dialog.open){busy = false;$('#toPayment').textContent = isLesson() ? t.book : t.next;syncReady()}
    });
  }

  // Today in the student's own time zone, as YYYY-MM-DD for the start date's earliest choice.
  function today(){
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function field(key, label, input, note = ''){
    return `<div class="checkout-field" data-field="${key}"><label for="${key}Input">${label}</label>${input}${note ? `<p class="checkout-field-note">${note}</p>` : ''}</div>`;
  }

  function render(){
    const lesson = isLesson();
    const zone = localTimeZone();
    const methods = methodOrder().map(key =>
      `<button class="button payment-method" type="button" data-method="${key}" aria-pressed="false">${t.methods[key]}</button>`).join('');
    dialog.lang = language === 'zh' ? 'zh-CN' : language;
    dialog.innerHTML = `
      <div class="dialog-heading"><h2 id="courseHeading">${lesson ? t.bookTitle : t.title}</h2><button class="close-button" id="closeDialog" type="button" aria-label="${t.close}">×</button></div>
      <p id="purchaseSummary" class="purchase-summary"></p>
      <section id="checkoutDetails" class="checkout-step">
        <form id="courseForm" novalidate>
          <span class="checkout-label" id="firstLabel">${t.firstTime}</span>
          <div class="payment-methods" role="group" aria-labelledby="firstLabel">
            <button class="button payment-method" type="button" data-new="yes" aria-pressed="false">${t.yes}</button>
            <button class="button payment-method" type="button" data-new="no" aria-pressed="false">${t.no}</button>
          </div>
          <div id="afterChoice" hidden>
          ${field('name', t.name, `<input id="nameInput" type="text" autocomplete="name" maxlength="60" placeholder="${t.namePlaceholder}">`)}
          ${field('email', t.email, `<input id="emailInput" type="email" inputmode="email" autocomplete="email" maxlength="254">`, t.emailNote)}
          <p id="emailError" class="checkout-error" role="alert" hidden>${t.emailError}</p>
          ${field('start', t.start, `<input id="startInput" type="date" min="${today()}">`)}
          ${lesson ? field('timezone', t.timezone, `<input id="timezoneInput" type="text" list="timezoneList" maxlength="80" autocomplete="off" value="${escapeHTML(zone ? zoneLabel(zone) : '')}" placeholder="${t.timezonePlaceholder}"><datalist id="timezoneList">${zoneOptions()}</datalist>`, t.timezoneNote) : ''}
          ${lesson ? field('first', t.first, `<input id="firstInput" type="datetime-local">`) : ''}
          ${lesson ? field('backup', t.backup, `<input id="backupInput" type="datetime-local">`, t.timeNote) : ''}
          <div id="checkoutTerms" class="checkout-terms" tabindex="0" role="region" aria-label="${lesson ? t.bookTermsLabel : t.termsLabel}">${TERMS[language][product.type]}<p>${TERMS[language].legal}</p></div>
          <p id="termsHint" class="checkout-terms-hint">${t.termsHint}</p>
          <label class="consent-check"><input id="termsCheck" type="checkbox" disabled><span>${t.check}</span></label>
          ${lesson ? '' : `<span class="checkout-label" id="methodLabel">${t.method}</span><div class="payment-methods" role="group" aria-labelledby="methodLabel">${methods}</div>`}
          <button id="toPayment" class="button primary" type="submit" disabled aria-describedby="nextHint">${lesson ? t.book : t.next}</button>
          <p id="nextHint" class="checkout-terms-hint">${lesson ? t.bookHint : t.hint}</p>
          </div>
        </form>
      </section>
      <section id="checkoutPayment" class="checkout-step" hidden>
        <p id="receivedNote" class="checkout-received" role="status"></p>
        <p id="notRecorded" class="checkout-not-recorded" role="alert" hidden></p>
        <p id="cnyNote" class="checkout-cny-note" hidden></p>
        <div id="qrBlock">
          <div class="payment-qr"><img id="qrImg" src="${QR.alipay}" width="260" height="260" alt=""></div>
          <p class="payment-hint" id="payHint"></p>
          <div class="checkout-pay-actions">
            <a id="openPay" class="button primary" href="${PAY_LINK}" target="_blank" rel="noopener noreferrer" hidden>${t.openAlipay}</a>
            <a id="saveQr" class="save-qr" href="${QR.alipay}" download></a>
          </div>
        </div>
        ${language === 'zh' ? contactBlock() : ''}
        <p class="detail-note">${t.help}<a href="${t.helpUrl}" target="_blank" rel="noopener noreferrer">${t.helpLink}</a></p>
        <div><button id="backToForm" class="text-button" type="button">${t.back}</button></div>
      </section>`;
    bind();
    if($('#copyWechat')) $('#copyWechat').addEventListener('click',copyWechat);
    syncFields();
  }

  // Chinese only: how to add my WeChat after paying (shown to first-time students in showQr).
  function contactBlock(){
    return `<div id="wechatContact" class="wechat-contact" hidden>
          <p class="checkout-label">${t.contactTitle}</p>
          <p class="wechat-id"><span>WeChat ID：<b id="wechatId">${WECHAT_ID}</b></span><button id="copyWechat" class="button" type="button">${t.copy}</button></p>
          ${isMobile ? `<a class="button primary" href="weixin://">${t.openWechat}</a>`
            : `<img class="wechat-qr" src="${WECHAT_QR}" width="160" height="160" alt="老师微信二维码">`}
          <p class="payment-hint">${t.contactHint}${t.contactNote}</p>
        </div>`;
  }
  async function copyWechat(){
    const button = $('#copyWechat');
    try{
      await navigator.clipboard.writeText(WECHAT_ID);
    }catch(error){
      // Older browsers: select the ID so the student can copy it by hand.
      getSelection().selectAllChildren($('#wechatId'));
      return;
    }
    button.textContent = t.copied;
    setTimeout(() => {button.textContent = t.copy}, 2000);
  }

  // Which fields show depends on 「第一次和老师上课？」 and the product type.
  function syncFields(){
    const lesson = isLesson(), chosen = isNew !== null;
    const show = {
      name:isNew === true || (lesson && isNew === false),
      email:isNew === true,
      start:isNew === true && !lesson,
      timezone:lesson && chosen, first:lesson && chosen, backup:lesson && chosen
    };
    $('#afterChoice').hidden = !chosen;
    for(const element of dialog.querySelectorAll('[data-field]')) element.hidden = !show[element.dataset.field];
    if(!show.email) $('#emailError').hidden = true;
    for(const button of dialog.querySelectorAll('[data-new]')) button.setAttribute('aria-pressed',String((button.dataset.new === 'yes') === isNew && chosen));
    for(const button of dialog.querySelectorAll('[data-method]')) button.setAttribute('aria-pressed',String(button.dataset.method === method));
    const p = price();
    $('#purchaseSummary').textContent = `${product.name[language]}${isStudentPrice() ? t.student : ''} · ${t.price(p.cny, p)}`;
    syncReady();
  }

  const value = key => ($(`#${key}Input`)?.value || '').trim();
  function missing(){
    if(isNew === null) return true;
    if(!$('#termsCheck').checked) return true;
    if(!isLesson() && !method) return true;
    if(isNew && !validEmail(value('email'))) return true;
    if(isNew && !value('name')) return true;
    if(isNew && !isLesson() && !value('start')) return true;
    if(isLesson() && (!value('name') || !value('timezone') || !value('first') || !value('backup'))) return true;
    return false;
  }
  function syncReady(){
    const ready = !missing();
    $('#toPayment').disabled = busy || !ready;
    $('#nextHint').hidden = ready;
    return ready;
  }
  function unlockTerms(){
    const terms = $('#checkoutTerms'), check = $('#termsCheck');
    if(!check.disabled) return;
    if(terms.scrollTop + terms.clientHeight >= terms.scrollHeight - 4){check.disabled = false;$('#termsHint').hidden = true}
  }
  function showStep(stepId){
    for(const step of dialog.querySelectorAll('.checkout-step')) step.hidden = step.id !== stepId;
    dialog.scrollTop = 0;
  }

  function bind(){
    $('#checkoutTerms').addEventListener('scroll',unlockTerms);
    for(const button of dialog.querySelectorAll('[data-new]')) button.addEventListener('click',() => {
      if(busy) return;isNew = button.dataset.new === 'yes';syncFields();requestAnimationFrame(unlockTerms);
    });
    for(const button of dialog.querySelectorAll('[data-method]')) button.addEventListener('click',() => {
      if(busy) return;method = button.dataset.method;syncFields();
    });
    // Date and time: a click opens the calendar first (typing into the fields still works).
    for(const input of dialog.querySelectorAll('input[type="date"], input[type="datetime-local"]')) input.addEventListener('click',() => {
      try{input.showPicker()}catch{ /* Older browsers open their own picker or allow typing. */ }
    });
    $('#courseForm').addEventListener('input',syncFields);
    $('#courseForm').addEventListener('change',syncFields);
    const email = $('#emailInput');
    email.addEventListener('blur',() => {$('#emailError').hidden = !email.value.trim() || validEmail(email.value)});
    $('#closeDialog').addEventListener('click',() => {if(!busy) dialog.close()});
    $('#backToForm').addEventListener('click',() => {if(!busy) showStep('checkoutDetails')});
    $('#courseForm').addEventListener('submit',submit);
  }

  // Alipay / WeChat Pay: the personal QR code, as on the score pages.
  function showQr(){
    const wechat = method === 'wechat', image = QR[method], p = price();
    $('#receivedNote').textContent = t.received[product.type];
    $('#qrBlock').hidden = false;
    $('#qrImg').src = image;$('#qrImg').alt = t.qrAlt[method];
    const save = $('#saveQr');
    save.href = image;save.download = t.qrFile[method];save.hidden = !wechat;
    $('.payment-qr').hidden = isMobile && !wechat;
    const wechatPhone = wechat && isMobile;
    save.textContent = wechatPhone ? t.saveWechat : t.saveQr;
    save.className = wechatPhone ? 'button primary' : 'save-qr';
    $('#openPay').hidden = !isMobile || wechat;
    $('#payHint').textContent = wechat ? t.wechatHint(p.cny) : t.alipayHint(p.cny);
    if($('#wechatContact')) $('#wechatContact').hidden = !isNew;
    $('#cnyNote').hidden = !t.cnyOnly;
    if(t.cnyOnly) $('#cnyNote').textContent = t.cnyOnly(p.cny, p);
    showStep('checkoutPayment');
  }
  function showBooked(){
    $('#receivedNote').textContent = t.booked;
    $('#qrBlock').hidden = true;$('#cnyNote').hidden = true;
    showStep('checkoutPayment');
  }

  async function submit(event){
    event.preventDefault();
    if(busy || !syncReady()) return;
    busy = true;
    const button = $('#toPayment');
    button.disabled = true;button.textContent = t.busy;
    const p = price(), lesson = isLesson();
    const productName = product.name.zh + (isStudentPrice() ? '（学员优惠价）' : '');
    const amount = lesson ? `¥${p.cny} / $${p.usd} / ¥${p.jpy}（待确认时间后付款）`
      : method === 'stripe' ? `$${p.usd} / ¥${p.jpy} / ¥${p.cny} 人民币（Stripe，按地区结算）` : `¥${p.cny} 人民币`;
    const recorded = window.orderSheet ? window.orderSheet.record({
      kind:'course', order, product:productName, amount,
      method:lesson ? '预约（未付款）' : SHEET_METHOD[method],
      student:isNew ? '新学员' : '老学员',
      name:value('name'), email:isNew ? value('email') : '',
      start:isNew && !lesson ? value('start') : '',
      timezone:lesson ? value('timezone') : '', first:lesson ? value('first') : '', backup:lesson ? value('backup') : '',
      language:SHEET_LANGUAGE[language]
    }) : Promise.resolve(false);
    if(!lesson && method === 'stripe'){
      await Promise.race([recorded, new Promise(resolve => setTimeout(resolve, 3000))]);
      window.stripeCheckout.redirect(p.url, `${order}_${id}`, isNew ? value('email') : '');
      return;
    }
    $('#receivedNote').hidden = false;$('#notRecorded').hidden = true;
    // The order sheet is on Google, which mainland China blocks without a VPN: if nothing reached it,
    // ask the student to message me instead.
    const notReached = message => {
      $('#receivedNote').hidden = true;
      $('#notRecorded').innerHTML = message(t.helpUrl);$('#notRecorded').hidden = false;
    };
    if(lesson){
      const ok = await recorded;showBooked();
      if(!ok) notReached(t.notBooked);
    }else{
      showQr();
      recorded.then(ok => {if(!ok) notReached(t.notRecorded)});
    }
    busy = false;button.textContent = lesson ? t.book : t.next;syncReady();
  }

  function open(productId){
    if(busy || (dialog && dialog.open) || !PRODUCTS[productId]) return;
    if(!dialog) build();
    id = productId;product = PRODUCTS[productId];
    language = TEXT[document.documentElement.dataset.siteLanguage] ? document.documentElement.dataset.siteLanguage : 'zh';
    t = TEXT[language];isNew = null;method = null;order = makeOrder();
    render();
    lastFocus = document.activeElement;
    document.body.style.overflow = 'hidden';showStep('checkoutDetails');dialog.showModal();
    requestAnimationFrame(unlockTerms);
  }

  document.addEventListener('click',event => {
    const trigger = event.target.closest('[data-course-checkout]');
    if(!trigger) return;
    event.preventDefault();open(trigger.dataset.courseCheckout);
  });
  window.courseCheckout = {open};
})();

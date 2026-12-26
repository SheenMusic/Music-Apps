/* 任务卡片：把最近一次课的课后任务放到首页最上面，做完一条勾一条（studentData.taskCard: true 才显示）。
   勾选存在教室的 Cloudflare 服务（classroom 仓库 src/index.js 的 /api/tasks），手机和电脑一致，
   Teacher 页也能看到。身份用学员自己的教室链接。本机也留一份：没网时照样能勾，下次打开再补传。 */
(() => {
  'use strict';
  const current=studentData.taskCard ? DashboardLogic.currentTasks(studentData) : null;
  if(!current || !studentData.classroom)return;
  const card=document.getElementById('taskCard');
  const make=(tag,className,value='')=>{
    const node=document.createElement(tag);node.className=className;node.textContent=value;
    return node;
  };

  // ---- 勾选状态：done = 服务器上的结果，pending = 还没传上去的改动 ----
  const link=new URL(studentData.classroom),who=Object.fromEntries(new URLSearchParams(link.hash.slice(1)));
  const storageKey=`sheen.tasks.${who.room}.${current.lesson}`;
  let state={done:{},pending:{}};
  try {state={...state,...JSON.parse(localStorage.getItem(storageKey))};} catch { /* 从空白开始 */ }
  const save=()=>{try {localStorage.setItem(storageKey,JSON.stringify(state));} catch { /* 不留本机副本 */ }};
  const isDone=i=>state.pending[i] ?? Boolean(state.done[i]);

  // ---- 陪练系统：抽查通过后自动勾选 ----
  // 练习页（tools/ 里的音阶练习、和弦连接）和这里同一个网站，通过时在本机记一笔；这里看到后勾上，再照常同步。
  // 「系统通过」存成编号 +15 的一条（服务器最多 30 条），时间就是通过的时间。Teacher 页只数前面的真任务。
  const PASSED='sheen.practicePassed',AUTO=15,page=location.pathname.replace(/index\.html$/,'');
  const practiceUrl=(url,i)=>/^\/tools\/(scale-practice|chord-connection)\//.test(url) && i<AUTO
    ? `${url}#${new URLSearchParams({page,lesson:current.lesson,task:i})}` : url;
  function collectPassed(){
    let all;
    try {all=JSON.parse(localStorage.getItem(PASSED)) || {};} catch {return;}
    const mine=current.items.map((_,i)=>[i,`${page}|${current.lesson}|${i}`]).filter(([,key])=>all[key]);
    if(!mine.length)return;
    for(const [i,key] of mine){state.pending[i]=true;state.pending[i+AUTO]=true;delete all[key];}
    try {localStorage.setItem(PASSED,JSON.stringify(all));} catch { /* 下次再记 */ }
    save();render();
  }

  async function request(set){
    const response=await fetch(`${link.origin}/api/tasks`,{method:'POST',body:JSON.stringify({...who,lesson:current.lesson,set})});
    if(!response.ok)throw new Error(`任务同步失败 ${response.status}`);
    state.done=(await response.json()).done;
  }
  async function sync(){
    try {
      const waiting=Object.keys(state.pending);
      if(!waiting.length)await request();
      for(const task of waiting){
        const done=state.pending[task];
        await request({task:Number(task),done});
        if(state.pending[task]===done)delete state.pending[task];   // 传的时候又改了，就留着再传
      }
      note.hidden=true;
    } catch(error) {
      console.warn(error.message);
      note.hidden=!Object.keys(state.pending).length;
    }
    save();render();
  }
  // 一次只跑一个，避免旧的结果盖掉新的勾选。
  let queue=Promise.resolve();
  const syncSoon=()=>{queue=queue.then(sync);};

  // ---- 界面 ----
  const head=make('button','task-head');head.type='button';head.setAttribute('aria-controls','taskList');
  const title=make('span','task-title'),count=make('span','task-count'),arrow=make('span','course-toggle-arrow');
  arrow.setAttribute('aria-hidden','true');head.append(title,count,arrow);
  const list=make('ul','task-list');list.id='taskList';
  const boxes=current.items.map((item,i)=>{
    const row=make('li','task-row'),label=make('label','task-label'),box=make('input','task-box');
    box.type='checkbox';
    box.addEventListener('change',()=>{state.pending[i]=box.checked;save();render();syncSoon();});
    const text=make('span','task-text',item.text),auto=make('small','task-auto');auto.hidden=true;
    label.append(box,make('span','task-body'));label.lastChild.append(text,auto);row.append(label);
    const url=item.url==='notes' ? studentData.notes : practiceUrl(item.url,i);
    if(url){
      const open=make('a','task-open','打开 ↗');open.href=url;open.target='_blank';open.rel='noopener noreferrer';
      open.setAttribute('aria-label',`打开：${item.text}，在新标签页打开`);row.append(open);
    }
    list.append(row);
    return box;
  });
  const note=make('p','task-note','暂时连不上网络，勾选已记在这台设备上，下次打开会自动同步。');note.hidden=true;
  card.append(head,list,note);card.hidden=false;

  // 全部完成后收成一行，点一下可以再展开。
  let opened=false;
  head.addEventListener('click',()=>{opened=!opened;render();});
  function render(){
    const finished=boxes.filter((box,i)=>{
      box.checked=isDone(i);box.closest('li').classList.toggle('done',box.checked);
      const auto=box.closest('li').querySelector('.task-auto'),when=new Date(state.done[i+AUTO] || Date.now());
      auto.hidden=!box.checked || !isDone(i+AUTO);
      auto.textContent=`系统通过 · ${when.getMonth()+1} 月 ${when.getDate()} 日`;
      return box.checked;
    }).length;
    const all=finished===boxes.length;
    if(!all)opened=false;
    title.textContent=all ? '本周任务已完成' : '本周任务';
    count.textContent=`${finished} / ${boxes.length}`;
    head.disabled=!all;arrow.hidden=!all;list.hidden=all && !opened;
    head.setAttribute('aria-expanded',String(!list.hidden));
    card.classList.toggle('all-done',all);
  }
  render();collectPassed();syncSoon();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){collectPassed();syncSoon();}});
  window.addEventListener('storage',event=>{if(event.key===PASSED){collectPassed();syncSoon();}});
  window.addEventListener('online',syncSoon);
})();

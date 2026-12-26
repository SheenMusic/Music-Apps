/* Course-centric shared rendering. Progress, billing, dates and access remain independent. */
(() => {
  'use strict';
  const L=DashboardLogic;
  const text=(tag,value,className)=>{
    const node=document.createElement(tag);node.textContent=value;
    if(className)node.className=className;
    return node;
  };
  const lessonRange=numbers=>{
    const values=[...new Set(numbers)].sort((a,b)=>a-b);
    const lesson=n=>`Lesson ${String(n).padStart(2,'0')}`;
    return values.length>1 && values.every((n,i)=>!i || n===values[i-1]+1)
      ? `${lesson(values[0])}–${String(values.at(-1)).padStart(2,'0')}` : values.map(lesson).join('、');
  };
  const dateFormatter=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const displayDate=(date,withTime=true)=>{
    const parts=dateFormatter.formatToParts(new Date(date)),get=type=>parts.find(p=>p.type===type).value;
    return `${get('year')}.${get('month')}.${get('day')}${withTime ? ` ${get('hour')}:${get('minute')}` : ''}`;
  };
  const sessionTime=session=>Date.parse(session.start || `${session.date}T00:00:00+08:00`);
  const courseTitle=course=>course.type==='private-lesson' ? '一对一课' : L.getCourseTitle(course,courseCatalog);
  const isWeChat=/MicroMessenger/i.test(navigator.userAgent);
  const canDownload=typeof Blob==='function' && typeof TextEncoder==='function' && typeof URL.createObjectURL==='function' && typeof URL.revokeObjectURL==='function' && 'download' in document.createElement('a');
  const entries=[];
  // The practice-sync note only matters to students with practice links (short training courses).
  let hasPractice=false;
  document.title=`${studentData.studentName} · Learning Dashboard`;
  document.getElementById('studentName').textContent=studentData.studentName;
  // 可选 studentData.classroom = 学生专属的网页教室链接：右上角显示「进教室」。
  const classroom=document.getElementById('classroomTool');
  if(studentData.classroom) classroom.href=studentData.classroom;
  classroom.hidden=!studentData.classroom;
  // 可选 studentData.notes = 学生自己的飞书笔记链接：右上角显示「我的笔记」。
  const notes=document.getElementById('notesTool');
  if(studentData.notes) notes.href=studentData.notes;
  notes.hidden=!studentData.notes;
  // Remember who uses this browser, so practice results can be sent with the student's name
  // (assets/practice-sync.js). Skipped on the teacher's own device (set by /teacher/).
  try {
    if(!localStorage.getItem('sheen.teacherDevice')){
      const id=location.pathname.split('/').filter(Boolean)[1] || '';
      localStorage.setItem('sheen.student',JSON.stringify({id,name:studentData.studentName}));
    }
  } catch { /* Without storage, practice results are recorded as 未识别. */ }

  function disclosure(label,panel,id) {
    panel.id=id;panel.hidden=true;
    const button=text('button','','course-toggle');button.type='button';
    button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',id);
    const arrow=text('span','','course-toggle-arrow');arrow.setAttribute('aria-hidden','true');
    button.append(arrow,text('span',label));
    const close=()=>{
      button.setAttribute('aria-expanded','false');panel.hidden=true;
      panel.querySelectorAll('.record-toggle').forEach(toggle=>{
        toggle.setAttribute('aria-expanded','false');document.getElementById(toggle.getAttribute('aria-controls')).hidden=true;
      });
    };
    button.addEventListener('click',()=>{
      if(button.getAttribute('aria-expanded')==='true') close();
      else {button.setAttribute('aria-expanded','true');panel.hidden=false;}
    });
    panel.append(courseResourceUI.collapseButton(()=>{close();button.focus();},`收起${label}`));
    return button;
  }
  // 「要点：说明」中冒号前的短要点加粗，便于扫读。
  function detailItem(item) {
    const li=document.createElement('li'), split=item.indexOf('：');
    if(split>0 && split<=20){li.append(text('strong',item.slice(0,split).trim()),'：'+item.slice(split+1).trim());}
    else li.textContent=item;
    return li;
  }
  function detailSections(sections,tag) {
    const box=text('div','','record-details');
    for(const section of sections){
      box.append(text(tag,section.heading));
      if(section.items){const list=document.createElement('ul');section.items.forEach(item=>list.append(detailItem(item)));box.append(list);}
      if(section.sections)box.append(detailSections(section.sections,'p'));
    }
    return box;
  }
  // Lesson records sit open on the card: newest 3 first, the rest behind 「查看全部」.
  // Topics show inline; only detailed notes or homework need a tap.
  const visibleRecords=3;
  function privateRecords(course,index,summary=L.summarizePrivateLesson(course)) {
    const panel=text('div','','course-records');
    panel.append(text('h5','上课记录','records-label'));
    const records=text('ol','','resource-list session-list');
    // Stable reverse order makes the latest appended record first on the same date.
    [...summary.sessions].reverse().sort((a,b)=>sessionTime(b)-sessionTime(a)).forEach((session,i)=>{
      const row=text('li','','resource-row session-row');
      const noteContent={...L.getSessionNotes(session),details:Array.isArray(session.details) ? session.details : []};
      const recordMaterials=materialItems([session],true);
      const hasNotes=noteContent.details.length>0 || noteContent.homework.length>0 || recordMaterials.length>0;
      if(i>=visibleRecords)row.hidden=true;
      const heading=document.createElement(hasNotes ? 'button' : 'div');heading.className='record-heading';
      if(hasNotes){heading.type='button';heading.classList.add('record-toggle');}
      heading.append(text('span',session.date ? session.date.replace(/-/g,'.') : displayDate(session.start,false),'record-date'),text('span',session.countLabel || (session.durationMinutes!==undefined ? L.formatLessonMinutes(session.durationMinutes) : ''),'record-duration'));
      if(session.title)heading.append(text('span',session.title,'record-title'));
      if(noteContent.topics.length)heading.append(text('span',noteContent.topics.join(' · '),'record-topics'));
      row.append(heading);
      if(hasNotes){
        const notes=text('div','','record-notes');notes.id=`record-${index}-${i}`;notes.hidden=true;
        heading.setAttribute('aria-expanded','false');heading.setAttribute('aria-controls',notes.id);
        const arrow=text('span','','course-toggle-arrow');arrow.setAttribute('aria-hidden','true');heading.prepend(arrow);
        for(const [key,label] of [['details','具体内容'],['homework','课后任务']]){
          if(!noteContent[key]?.length)continue;
          notes.append(text('h5',label));
          if(key==='details')notes.append(detailSections(noteContent.details,'h6'));
          else {const list=document.createElement('ul');noteContent[key].forEach(item=>list.append(text('li',item.text ?? item)));notes.append(list);}
        }
        if(recordMaterials.length)notes.append(text('h5','相关资料'),materialList(recordMaterials,false));
        heading.addEventListener('click',()=>{
          const expanded=heading.getAttribute('aria-expanded')!=='true';heading.setAttribute('aria-expanded',String(expanded));notes.hidden=!expanded;
        });
        row.append(notes);
      }
      records.append(row);
    });
    panel.append(records);
    const hidden=summary.sessions.length-visibleRecords;
    if(hidden>0){
      const more=text('button',`查看全部 ${summary.sessions.length} 次`,'records-more');more.type='button';more.setAttribute('aria-expanded','false');
      more.addEventListener('click',()=>{
        const open=more.getAttribute('aria-expanded')!=='true';
        [...records.children].forEach((row,i)=>{if(i>=visibleRecords)row.hidden=!open;});
        more.setAttribute('aria-expanded',String(open));more.textContent=open ? '收起' : `查看全部 ${summary.sessions.length} 次`;
      });
      panel.append(more);
    }
    return {summary,panel};
  }
  // Lesson materials (PDF, MP3) sit on the course row itself: one tap opens them, newest lesson first.
  // Items marked inRecord stay inside their lesson record (past homework, no longer in use).
  function courseMaterials(sessions){
    const items=materialItems([...sessions].reverse().sort((a,b)=>sessionTime(b)-sessionTime(a)),false);
    if(!items.length)return null;
    const box=text('div','','course-materials');
    box.append(text('p','学习资料','course-materials-label'),materialList(items,true));
    return box;
  }
  function materialItems(sessions,inRecord){
    return sessions.flatMap(session=>(Array.isArray(session.materials) ? session.materials : [])
      .filter(item=>Boolean(item.inRecord)===inRecord).map(item=>({item,session})));
  }
  function materialList(items,showDate){
    const list=text('ul','','course-materials-list');
    items.forEach(({item,session})=>{
      const li=document.createElement('li');
      const url=(studentData.filesURL || './')+encodeURIComponent(item.file);
      const date=showDate ? text('span',session.date ? session.date.replace(/-/g,'.') : displayDate(session.start,false),'course-materials-date') : '';
      // MP3: a player right on the row, so it plays with one tap; PDF opens in a new window.
      if(/\.mp3$/i.test(item.file)){
        const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.src=url;
        li.classList.add('audio');li.append(text('span',item.title,'course-materials-title'),date,audio);
      }else{
        const link=text('a',`${item.title} ↗`,'training-link');link.href=url;link.target='_blank';link.rel='noopener';
        li.append(link,date);
      }
      list.append(li);
    });
    return list;
  }
  // Balance as a picture: one dot per lesson for count packages, a bar for minute packages.
  function meter(used,total,label,dots){
    const box=text('div','','course-meter');
    const track=text('div','',dots ? 'meter-dots' : 'meter-bar');track.setAttribute('aria-hidden','true');
    if(dots)for(let i=0;i<total;i++)track.append(text('span','',i<used ? 'used' : ''));
    else {const fill=text('span');fill.style.width=`${Math.max(0,Math.min(100,used/total*100))}%`;track.append(fill);}
    box.append(track,text('p',label,'course-balance'));
    return box;
  }
  // Course rules behind the validity line: payment, package, dates, pauses, then how lessons are counted.
  const frozenDays=pack=>Math.round((Date.parse(pack.end)-Date.parse(pack.pausedFrom))/86400000);
  function packageRules(course){
    const pack=course.lessonPackage,day=value=>displayDate(value,false),now=Date.now();
    const box=text('div','','package-rules');
    const facts=document.createElement('dl');
    const add=(label,value)=>{facts.append(text('dt',label),text('dd',value));};
    if(pack.paidDate)add('付费日期',pack.paidDate.replace(/-/g,'.'));
    add('课时包',pack.purchasedSessions!==undefined ? `${pack.purchasedSessions} 次` : L.formatLessonMinutes(pack.purchasedMinutes));
    add('开始日期',day(pack.start));
    if(pack.pausedFrom){
      add('暂停日期',day(pack.pausedFrom));
      add('剩余有效期',`${frozenDays(pack)} 天`);
    } else {
      add('截止日期',day(pack.end));
      if(pack.extendedFrom)add('有效期调整',`${day(pack.extendedFrom)} → ${day(pack.end)}`);
    }
    if(course.pausedUntil && Date.parse(course.pausedUntil)>now)add('暂停至',day(course.pausedUntil));
    box.append(facts);
    const rules=text('ul','','rule-list');
    const counted=pack.purchasedSessions!==undefined;
    (counted
      ? ['每上一次课计 1 次']
      : ['按实际上课时长扣除，精确到分钟','不预扣，不按整小时取整']
    ).concat(['有效期内可以暂停一次','暂停期间有效期停止计时，复课后按剩余天数顺延']).forEach(item=>rules.append(text('li',item)));
    box.append(text('h5','计费规则'),rules);
    return box;
  }
  // The validity line opens the rules; the closed line stays one short sentence.
  function validityToggle(course,index){
    const pack=course.lessonPackage,now=Date.now();
    const label=pack.pausedFrom ? `有效期剩余 ${frozenDays(pack)} 天 · 暂停期间不计时`
      : Date.parse(pack.end)<=now ? `已于 ${displayDate(pack.end,false)} 到期` : `有效期至 ${displayDate(pack.end,false)}`;
    const panel=packageRules(course);panel.id=`course-rules-${index}`;panel.hidden=true;
    const button=text('button','','validity-toggle');button.type='button';
    button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',panel.id);
    const arrow=text('span','','course-toggle-arrow');arrow.setAttribute('aria-hidden','true');
    button.append(text('span',label),arrow);
    button.addEventListener('click',()=>{
      const open=button.getAttribute('aria-expanded')!=='true';
      button.setAttribute('aria-expanded',String(open));panel.hidden=!open;
    });
    return {button,panel};
  }
  function systemResources(course){
    if(!course.accessEnabled)return null;
    const resources=courseCatalog.courses[course.id] || (course.id==='interval-theory' ? intervalTheoryResources : null);
    const supplements=courseCatalog.supplementaryExercises.filter(item=>item.isSupplementary && (course.accessibleSupplementary || []).includes(item.id));
    if(!(course.accessibleLessons?.length || supplements.length))return null;
    const panel=text('div','','course-resources'),list=text('ul','','resource-list');
    for(const number of course.accessibleLessons || []){
      const resource=resources?.lessons.find(item=>item.number===number && item.isFormal);
      list.append(resource ? courseResourceUI.lessonRow(resource) : text('li',`Lesson ${String(number).padStart(2,'0')} · 资源待补充`,'resource-row'));
    }
    panel.append(list);
    if(supplements.length){
      const group=text('section','','supplementary-access');group.append(text('h5','补充训练'));
      const extra=text('ul','','resource-list');supplements.forEach(item=>extra.append(courseResourceUI.supplementaryRow(item)));group.append(extra);panel.append(group);
    }
    return panel;
  }
  // Current courses first, finished ones after and smaller; data order kept within each group.
  const rankOf=course=>{
    const value=L.computeCourseStatus(studentData,course,Date.now());
    return /进行中|暂停|尚未开始|待开课/.test(value) ? 0 : value==='已过期' ? 1 : value ? 2 : 3;
  };
  const ordered=studentData.courses.map(course=>({course,rank:rankOf(course)})).sort((a,b)=>a.rank-b.rank);
  const hasCurrent=ordered.some(item=>item.rank===0);
  // Opened practice material is in use, not history: keep it in view right after the current courses.
  if(hasCurrent){
    ordered.forEach(item=>{if(item.course.status==='supplementary')item.rank=0;});
    ordered.sort((a,b)=>a.rank-b.rank);
  }
  const historyRows=text('ol','','course-list course-history');
  ordered.forEach(({course,rank},index)=>{
    const row=text('li','','course-row glass');row.dataset.course=course.id;
    if(rank>0)row.classList.add('finished');
    const content=text('div','','course-content');
    const head=text('div','','course-head');
    const status=text('span','','status-chip course-status');
    head.append(text('h2',courseTitle(course),'course-title'),status);
    content.append(head);
    row.append(content);
    const deadline=text('p','','course-deadline');deadline.hidden=true;
    const deadlineText=text('span','','deadline-text');
    const calendar=text('button','添加到日历','calendar-button');calendar.type='button';calendar.hidden=true;
    const calendarNotice=text('span','请在系统浏览器中打开本页后再添加到日历','calendar-notice');calendarNotice.hidden=true;
    // 有效期变更：小圆圈 i，点按后在下方显示一行淡色说明。
    const infoButton=text('button','i','deadline-info');infoButton.type='button';infoButton.hidden=true;
    const infoNote=text('span','','deadline-note');infoNote.hidden=true;infoNote.id=`deadline-note-${index}`;
    infoButton.setAttribute('aria-label','有效期变更说明');infoButton.setAttribute('aria-expanded','false');infoButton.setAttribute('aria-controls',infoNote.id);
    const closeNote=()=>{infoNote.hidden=true;infoButton.setAttribute('aria-expanded','false');};
    infoButton.addEventListener('click',event=>{
      event.stopPropagation();
      const open=infoNote.hidden;infoNote.hidden=!open;infoButton.setAttribute('aria-expanded',String(open));
    });
    document.addEventListener('click',event=>{if(!infoNote.hidden && !infoNote.contains(event.target))closeNote();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape' && !infoNote.hidden){closeNote();infoButton.focus();}});
    deadline.append(deadlineText,infoButton,calendar,calendarNotice,infoNote);
    try {
      let panel,materials=null,rules=null;
      if(course.type==='private-lesson' && course.legacyBilling && course.lessonPackage?.purchasedSessions!==undefined){
        // Old pricing: lessons counted, not minutes; a paused package shows the validity days it keeps.
        const summary=L.summarizeLegacyCountPackage(course),result=privateRecords(course,index,summary);
        content.append(meter(summary.usedSessions,summary.purchasedSessions,`剩余 ${summary.remainingSessions} / ${summary.purchasedSessions} 次`,true));
        rules=validityToggle(course,index);
        panel=summary.sessions.length ? result.panel : null;
      } else if(course.type==='private-lesson' && course.legacyBilling){
        if(!L.validatePrivateLesson(course).valid)throw new RangeError('旧规则一对一课配置无效');
        panel=null;
      } else if(course.type==='private-lesson'){
        const result=privateRecords(course,index);
        if(course.singleBooking)content.append(text('p','单次预约','course-balance'));
        else {
          content.append(meter(result.summary.usedMinutes,result.summary.purchasedMinutes,`剩余 ${L.formatLessonMinutes(result.summary.remainingMinutes)} / ${L.formatLessonMinutes(result.summary.purchasedMinutes)}`,false));
          rules=validityToggle(course,index);
        }
        panel=result.summary.sessions.length ? result.panel : null;
        materials=courseMaterials(result.summary.sessions);
      } else {
        panel=systemResources(course);
        if(panel && rank===0)hasPractice=true;   // Only current courses need the sync note.
      }
      // Packages: the validity line opens the rules, and the calendar link moves inside them.
      if(rules){content.append(rules.button,rules.panel);rules.panel.append(deadline);deadline.classList.add('in-rules');}
      else content.append(deadline);
      if(materials)content.append(materials);
      if(panel && course.type==='private-lesson'){
        content.append(panel);
      } else if(panel){
        row.classList.add('with-resources');
        const label=course.status==='completed' || !course.currentLessons?.length ? '课程资料' : `当前进度：${lessonRange(course.currentLessons)}`;
        content.append(disclosure(label,panel,`course-access-${index}`));row.append(panel);
      } else if(course.type!=='private-lesson' && course.currentLessons?.length){
        content.append(text('p',`当前进度：${lessonRange(course.currentLessons)}`,'course-current'));
      }
    } catch(error){
      content.append(text('p','课时记录暂不可用，请联系老师核对。','muted'));console.error('课时记录无效：',error.message);
    }
    const association=L.resolveCoursePeriod(studentData,course,Date.now());
    if(association.reason)console.warn(`课程有效期未显示：${course.id}（${association.reason}）`);
    calendar.addEventListener('click',()=>{
      const now=Date.now(),{period}=L.resolveCoursePeriod(studentData,course,now);
      if(course.status==='completed' || !period || Date.parse(period.end)<=now || isWeChat || !canDownload)return;
      const ics=L.buildIcs({studentName:studentData.studentName,period,now,courseId:course.id,courseTitle:courseTitle(course)});
      const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='learning-period-end.ics';link.hidden=true;document.body.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    });
    entries.push({course,status,deadline,deadlineText,calendar,calendarNotice,infoButton,infoNote});
    (rank>0 && hasCurrent ? historyRows : document.getElementById('courseList')).append(row);
  });
  // Finished courses fold into one line under the current ones; with nothing current they stay in view.
  if(historyRows.children.length){
    const toggle=text('button','','history-toggle');toggle.type='button';
    toggle.setAttribute('aria-expanded','false');historyRows.id='courseHistory';toggle.setAttribute('aria-controls',historyRows.id);historyRows.hidden=true;
    const arrow=text('span','','course-toggle-arrow');arrow.setAttribute('aria-hidden','true');
    toggle.append(arrow,text('span',`历史课程 · ${historyRows.children.length} 门`));
    toggle.addEventListener('click',()=>{
      const open=toggle.getAttribute('aria-expanded')!=='true';
      toggle.setAttribute('aria-expanded',String(open));historyRows.hidden=!open;
    });
    document.getElementById('courseList').after(toggle,historyRows);
  }
  document.querySelector('.practice-sync-note').hidden=!hasPractice;
  document.getElementById('courseList').classList.toggle('single',document.getElementById('courseList').children.length===1);
  // Chip colours: green learning, amber paused, blue not started yet, grey finished or expired.
  const stateOf=value=>/学习中|进行中/.test(value) ? 'active' : /暂停/.test(value) ? 'paused' : /尚未开始|待开课/.test(value) ? 'upcoming' : value ? 'done' : '';
  // 下次上课: optional studentData.nextLesson = {start: '…+08:00'}; hidden once the lesson has started.
  // {pending: true} shows 「待定」 until a time is agreed; tentative: true adds 「（待定）」 after the time.
  const nextLesson=document.getElementById('nextLesson');
  const undecided=studentData.nextLesson?.pending===true;
  if(undecided)nextLesson.append(text('p','下次上课','next-lesson-label'),text('p','待定','next-lesson-time'));
  else if(studentData.nextLesson?.start){
    const start=new Date(studentData.nextLesson.start);
    const weekday=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',weekday:'short'}).format(start);
    const time=text('p',`${displayDate(start)}（${weekday}）`,'next-lesson-time');
    time.append(' ',text('span',`北京时间${studentData.nextLesson.tentative ? '（待定）' : ''}`,'next-lesson-zone'));
    nextLesson.append(text('p','下次上课','next-lesson-label'),time);
  }
  function updateStatus(){
    const now=Date.now(),overall=document.getElementById('learningStatus');
    nextLesson.hidden=!undecided && (!studentData.nextLesson?.start || Date.parse(studentData.nextLesson.start)<=now);
    overall.textContent=L.computeStudentStatus(studentData,now);overall.dataset.state=stateOf(overall.textContent);
    for(const entry of entries){
      const {course,status,deadline,deadlineText,calendar,calendarNotice,infoButton,infoNote}=entry;
      status.textContent=L.computeCourseStatus(studentData,course,now);
      status.dataset.state=stateOf(status.textContent);
      const {period}=L.resolveCoursePeriod(studentData,course,now);
      // A paused count package shows its remaining days instead of a fixed end date.
      const show=course.status!=='completed' && period!==null && !course.lessonPackage?.pausedFrom;
      deadline.hidden=!show;
      if(show)deadlineText.textContent=`有效期至 ${displayDate(period.end,!displayDate(period.end).endsWith(' 00:00'))}`;
      const extension=show ? L.describeExtension(period) : null;
      infoButton.hidden=!extension;
      if(extension)infoNote.textContent=extension;
      else infoNote.hidden=true;
      const future=show && Date.parse(period.end)>now;
      calendar.hidden=!future || isWeChat || !canDownload;
      calendarNotice.hidden=!future || !isWeChat;
    }
  }
  updateStatus();setInterval(updateStatus,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateStatus();});
  window.addEventListener('pageshow',updateStatus);
})();

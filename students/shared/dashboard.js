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
  function privateRecords(course,index) {
    const summary=L.summarizePrivateLesson(course);
    const panel=text('div','','course-resources');
    const records=text('ol','','resource-list session-list');
    // Stable reverse order makes the latest appended record first on the same date.
    [...summary.sessions].reverse().sort((a,b)=>sessionTime(b)-sessionTime(a)).forEach((session,i)=>{
      const row=text('li','','resource-row session-row');
      const noteContent={...L.getSessionNotes(session),details:Array.isArray(session.details) ? session.details : []};
      const hasNotes=noteContent.topics.length>0 || noteContent.details.length>0 || noteContent.homework.length>0;
      const heading=document.createElement(hasNotes ? 'button' : 'div');heading.className='record-heading';
      if(hasNotes){heading.type='button';heading.classList.add('record-toggle');}
      heading.append(text('span',session.date ? session.date.replace(/-/g,'.') : displayDate(session.start,false),'record-date'),text('span',L.formatLessonMinutes(session.durationMinutes),'record-duration'));
      if(session.title)heading.append(text('span',session.title,'record-title'));
      row.append(heading);
      if(hasNotes){
        const notes=text('div','','record-notes');notes.id=`record-${index}-${i}`;notes.hidden=true;
        heading.setAttribute('aria-expanded','false');heading.setAttribute('aria-controls',notes.id);
        const arrow=text('span','','course-toggle-arrow');arrow.setAttribute('aria-hidden','true');heading.prepend(arrow);
        for(const [key,label] of [['topics','本次主题'],['details','具体内容'],['homework','课后任务']]){
          if(!noteContent[key]?.length)continue;
          notes.append(text('h5',label));
          if(key==='details')notes.append(detailSections(noteContent.details,'h6'));
          else {const list=document.createElement('ul');noteContent[key].forEach(item=>list.append(text('li',item)));notes.append(list);}
        }
        heading.addEventListener('click',()=>{
          const expanded=heading.getAttribute('aria-expanded')!=='true';heading.setAttribute('aria-expanded',String(expanded));notes.hidden=!expanded;
        });
        row.append(notes);
      }
      records.append(row);
    });
    panel.append(records);
    return {summary,panel};
  }
  // Lesson materials (PDF) sit on the course row itself: one tap opens them, newest lesson first.
  function courseMaterials(sessions){
    const items=[...sessions].reverse().sort((a,b)=>sessionTime(b)-sessionTime(a))
      .flatMap(session=>(Array.isArray(session.materials) ? session.materials : []).map(item=>({item,session})));
    if(!items.length)return null;
    const box=text('div','','course-materials');
    box.append(text('p','学习资料','course-materials-label'));
    const list=text('ul','','course-materials-list');
    items.forEach(({item,session})=>{
      const li=document.createElement('li');
      const link=text('a',`${item.title} ↗`,'training-link');link.href=`./${encodeURIComponent(item.file)}`;link.target='_blank';link.rel='noopener';
      li.append(link,text('span',session.date ? session.date.replace(/-/g,'.') : displayDate(session.start,false),'course-materials-date'));
      list.append(li);
    });
    box.append(list);
    return box;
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
  studentData.courses.forEach((course,index)=>{
    const row=text('li','','course-row');row.dataset.course=course.id;
    const content=text('div','','course-content');
    content.append(text('h4',courseTitle(course),'course-title'));
    const status=text('span','','status course-status');
    row.append(text('p',`Course ${String(index+1).padStart(2,'0')}`,'course-number'),content,status);
    const deadline=text('p','','course-deadline');deadline.hidden=true;
    const deadlineText=text('span');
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
      let panel,materials=null;
      if(course.type==='private-lesson' && course.legacyBilling){
        if(!L.validatePrivateLesson(course).valid)throw new RangeError('旧规则一对一课配置无效');
        panel=null;
      } else if(course.type==='private-lesson'){
        const result=privateRecords(course,index);
        content.append(text('p',course.singleBooking ? '单次预约' : `剩余 ${L.formatLessonMinutes(result.summary.remainingMinutes)}`,'course-balance'));
        panel=result.summary.sessions.length ? result.panel : null;
        materials=courseMaterials(result.summary.sessions);
      } else {
        panel=systemResources(course);
        if(panel)hasPractice=true;
      }
      content.append(deadline);
      if(materials)content.append(materials);
      if(panel){
        row.classList.add('with-resources');
        const label=course.type==='private-lesson' ? '当前进度' : course.status==='completed' || !course.currentLessons?.length ? '课程资料' : `当前进度：${lessonRange(course.currentLessons)}`;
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
    document.getElementById('courseList').append(row);
  });
  document.querySelector('.practice-sync-note').hidden=!hasPractice;
  function updateStatus(){
    const now=Date.now();document.getElementById('learningStatus').textContent=L.computeStudentStatus(studentData,now);
    for(const entry of entries){
      const {course,status,deadline,deadlineText,calendar,calendarNotice,infoButton,infoNote}=entry;
      status.textContent=L.computeCourseStatus(studentData,course,now);
      const {period}=L.resolveCoursePeriod(studentData,course,now);
      const show=course.status!=='completed' && period!==null;
      deadline.hidden=!show;
      if(show)deadlineText.textContent=`有效期至 ${displayDate(period.end)}`;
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

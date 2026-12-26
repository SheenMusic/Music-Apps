/* Teacher home: students first (filtered, one tap each), then read-only course links.
   It neither imports nor edits student records. */
(async () => {
  'use strict';
  const teacherRoster = await teacherAccess.ready;   // Nothing below runs until the page is unlocked.
  // Mark this browser as the teacher's: student dashboards opened here do not claim it, and
  // practice results done here are recorded as 「老师」 (assets/practice-sync.js).
  try {
    localStorage.setItem('sheen.teacherDevice', 'true');
    localStorage.removeItem('sheen.student');
  } catch { /* Storage unavailable: nothing to mark. */ }
  const L = DashboardLogic, now = Date.now();
  const text = (tag,value,className)=>{
    const node = document.createElement(tag);node.textContent = value;
    if (className) node.className = className;
    return node;
  };

  // ---- Students ----
  // 在读 = learning, paused or about to start; 已结束 = completed or expired. Test students only under 全部.
  const stateOf = value=>/学习中|进行中/.test(value) ? 'active' : /暂停/.test(value) ? 'paused' : /尚未开始|待开课/.test(value) ? 'upcoming' : value ? 'done' : '';
  // The roster keeps only course IDs; 音程理论基础 lives outside the catalog.
  const courseName = course=>course.type==='private-lesson' ? '一对一课'
    : course.id==='interval-theory' ? '音程理论基础' : L.getCourseTitle(course,courseCatalog) || course.id;
  const lessonText = course=>course.currentLessons?.length ? 'Lesson '+course.currentLessons.map(n=>String(n).padStart(2,'0')).join('、') : '';
  const balance = course=>course.singleBooking ? '单次预约'
    : course.remainingSessions!==undefined ? `剩余 ${course.remainingSessions} 次`
    : course.remainingMinutes!==undefined ? `剩余 ${L.formatLessonMinutes(course.remainingMinutes)}` : '';
  // One short line per student: current courses with their progress; finished students get course names only.
  const summary = (student,current)=>{
    const courses = student.courses.map(course=>({course,status:L.computeCourseStatus(student,course,now)}));
    const open = courses.filter(item=>stateOf(item.status)!=='done');
    const shown = current && open.length ? open : courses;
    return [...new Set(shown.map(({course})=>[courseName(course),course.type==='private-lesson' ? balance(course) : current ? lessonText(course) : ''].filter(Boolean).join(' ')))].join(' · ');
  };
  // One fixed classroom; students knock and the teacher lets them in.
  const classroom = document.getElementById('classroomLink');
  if (teacherRoster.classroom) {classroom.href = teacherRoster.classroom;classroom.hidden = false;}

  // ---- Schedule ----
  // Every date and time is Beijing time; another time zone (e.g. Tokyo) also gets its own local time.
  const DAY = 86400000, HOUR = 3600000, weekdays = ['一','二','三','四','五','六','日'];
  const dayOf = time=>Math.floor((time+8*HOUR)/DAY);          // Beijing day number
  const dateOf = day=>new Date(day*DAY);                      // Read with getUTC…
  const weekdayOf = day=>(dateOf(day).getUTCDay()+6)%7;       // Monday = 0
  const clock = (time,timeZone)=>new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone}).format(time);
  const lessons = teacherRoster.students.filter(student=>student.nextLesson && !student.test)
    .map(student=>({student,start:Date.parse(student.nextLesson)})).sort((a,b)=>a.start-b.start);
  function renderSchedule() {
    const time = Date.now(), today = dayOf(time);
    // Today's lessons stay until midnight, dimmed one hour after they start.
    const booked = lessons.filter(lesson=>dayOf(lesson.start)>=today);
    const days = Map.groupBy ? Map.groupBy(booked,lesson=>dayOf(lesson.start))
      : booked.reduce((map,lesson)=>map.set(dayOf(lesson.start),[...(map.get(dayOf(lesson.start)) || []),lesson]),new Map());
    // Two weeks from this Monday; more rows (up to five) when a lesson is booked further ahead.
    const monday = today-weekdayOf(today), last = Math.max(today,...days.keys());
    const weeks = Math.min(5,Math.max(2,Math.floor((last-monday)/7)+1));
    const grid = document.getElementById('scheduleGrid');
    grid.replaceChildren(...weekdays.map(name=>text('span',name,'schedule-weekday')));
    for (let day=monday;day<monday+weeks*7;day++) {
      const date = dateOf(day), count = days.get(day)?.length || 0;
      const cell = text('span',date.getUTCDate()===1 ? `${date.getUTCMonth()+1}月` : String(date.getUTCDate()),'schedule-day');
      if (day<today) cell.classList.add('past');
      if (day===today) cell.classList.add('today');
      if (count) {
        const dots = text('span','','schedule-dots');
        for (let i=0;i<Math.min(count,4);i++) dots.append(document.createElement('i'));
        cell.classList.add('booked');cell.append(dots);
      }
      grid.append(cell);
    }
    const agenda = document.getElementById('scheduleList');
    agenda.replaceChildren();
    if (!booked.length) agenda.append(text('p','暂无预约','schedule-empty'));
    for (const [day,items] of days) {
      const date = dateOf(day), near = {[today]:'今天',[today+1]:'明天',[today+2]:'后天'}[day];
      const heading = text('h3',near || `周${weekdays[weekdayOf(day)]}`,'schedule-date');
      heading.append(text('span',`${date.getUTCMonth()+1}月${date.getUTCDate()}日${near ? ` 周${weekdays[weekdayOf(day)]}` : ''}`));
      const rowsOfDay = text('ul','','schedule-lessons');
      items.forEach(({student,start})=>{
        const item = document.createElement('li'), link = document.createElement('a');
        link.href = student.url;link.target = '_blank';link.rel = 'noopener noreferrer';
        const beijing = clock(start,'Asia/Shanghai'), local = clock(start);
        link.append(text('span',beijing,'schedule-time'),text('span',`${student.name}${student.nextLessonTentative ? '（待定）' : ''}`,'student-name'));
        if (local!==beijing) link.append(text('span',`本地 ${local}`,'schedule-local'));
        if (time>start+HOUR) item.className = 'over';
        item.append(link);rowsOfDay.append(item);
      });
      agenda.append(heading,rowsOfDay);
    }
  }
  renderSchedule();
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) renderSchedule();});

  const list = document.getElementById('studentLinks'), rows = [];
  // Learning first, then not started, then paused, then finished, test students last; roster order (first class date) within each.
  const rank = {active:0,upcoming:1,paused:2,done:3,'':4};
  [...teacherRoster.students].sort((a,b)=>(a.test-b.test) || rank[stateOf(L.computeStudentStatus(a,now))]-rank[stateOf(L.computeStudentStatus(b,now))]).forEach(student=>{
    const status = L.computeStudentStatus(student,now), state = stateOf(status);
    const group = !student.test && state==='done' ? 'ended' : 'current';
    const item = document.createElement('li');item.className = 'student-row';
    const link = document.createElement('a');link.href = student.url;link.target = '_blank';link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label',`${student.name}，${status}，学习页在新标签页打开`);
    const top = text('span','','student-top');
    const chip = text('span',student.test ? '测试' : status,'status-chip');chip.dataset.state = student.test ? '' : state;
    top.append(text('span',student.name,'student-name'),chip);
    link.append(top,text('span',summary(student,group==='current'),'student-meta'));
    item.append(link);
    // Teacher-only shortcuts (e.g. Feishu notes) sit beside the row as small pills.
    if (student.teacherLinks?.length) {
      item.classList.add('has-extras');
      const extras = text('span','','student-extras');
      student.teacherLinks.forEach(({title,url})=>{
        const pill = text('a',`${title} ↗`,'student-extra');pill.href = url;pill.target = '_blank';pill.rel = 'noopener noreferrer';
        extras.append(pill);
      });
      item.append(extras);
    }
    list.append(item);rows.push({item,group});
  });
  // Task cards: how many of the latest homework items each student has ticked (classroom service,
  // read with the teacher's own classroom link). Without an answer nothing is shown.
  const taskMeta = new Map();
  teacherRoster.students.filter(student=>student.tasks).forEach(student=>{
    const node = text('span','','student-tasks');node.hidden = true;
    list.querySelector(`a[href="${student.url}"] .student-meta`).after(node);
    taskMeta.set(student.tasks,node);
  });
  async function refreshTasks() {
    if (!taskMeta.size || !teacherRoster.classroom) return;
    try {
      const url = new URL(teacherRoster.classroom), who = Object.fromEntries(new URLSearchParams(url.hash.slice(1)));
      const response = await fetch(`${url.origin}/api/tasks`,{method:'POST',body:JSON.stringify(who)});
      if (!response.ok) throw new Error(String(response.status));
      const {students} = await response.json();
      taskMeta.forEach((node,{room,lesson,total})=>{
        const done = Object.keys(students[room]?.[lesson] || {}).filter(task=>Number(task)<total).length;
        node.textContent = `任务 ${done}/${total}`;node.classList.toggle('done',done===total);node.hidden = false;
      });
    } catch (error) {console.warn('任务进度暂时读不到：',error.message);}
  }
  refreshTasks();
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) refreshTasks();});
  const counts = {current:0,ended:0,all:rows.length};
  rows.forEach(({group})=>{if (counts[group]!==undefined) counts[group]++;});
  const buttons = [...document.querySelectorAll('#studentFilter button')];
  buttons.forEach(button=>button.append(text('span',String(counts[button.dataset.filter]),'segment-count')));
  const applyFilter = filter=>{
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===filter)));
    let shown = 0;
    rows.forEach(({item,group})=>{item.hidden = filter!=='all' && group!==filter;if (!item.hidden) shown++;});
    list.hidden = !shown;document.getElementById('studentEmpty').hidden = Boolean(shown);
    try {localStorage.setItem('sheen.teacherFilter',filter);} catch { /* Not remembered. */ }
  };
  let saved = 'current';
  try {saved = localStorage.getItem('sheen.teacherFilter') || 'current';} catch { /* Default. */ }
  applyFilter(buttons.some(button=>button.dataset.filter===saved) ? saved : 'current');
  buttons.forEach(button=>button.addEventListener('click',()=>applyFilter(button.dataset.filter)));

  // ---- Course resources ----
  const groups = document.querySelectorAll('.resource-group');
  window.addEventListener('pageshow',()=>groups.forEach(group=>{group.open=false}));
  for (const [courseId, id] of [['interval-theory-v2', 'teacherTheoryV2'], ['interval-ear-training', 'teacherLessons'], ['interval-ear-training-v2', 'teacherLessonsV2'], ['chord-theory','teacherChord'], ['scales-modes','teacherScales']]) {
    const target = document.getElementById(id);
    courseCatalog.courses[courseId].lessons.filter(item=>item.isFormal)
      .forEach(item=>target.append(courseResourceUI.lessonRow(item)));
  }
  const theory = document.getElementById('teacherTheory');
  intervalTheoryResources.lessons.forEach(item=>theory.append(courseResourceUI.lessonRow(item)));
  // 补充训练按 courseId 放到各自课程下面
  for (const [courseId,id] of [['interval-ear-training','teacherSupplementary'],['interval-ear-training-v2','teacherSupplementaryV2'],['interval-theory','teacherTheorySupplementary']]) {
    const extra = document.getElementById(id);
    courseCatalog.supplementaryExercises.filter(item=>item.isSupplementary && item.courseId===courseId)
      .forEach(item=>extra.append(courseResourceUI.supplementaryRow(item)));
  }
  // Course summary: lesson count and how many students are currently on it.
  groups.forEach(group=>{
    const id = group.dataset.course, meta = group.querySelector('.group-meta');
    const lessons = group.querySelector('.resource-list').children.length;
    const learning = teacherRoster.students.filter(student=>!student.test && student.courses.some(course=>course.id===id
      && stateOf(L.computeCourseStatus(student,course,now))!=='done')).length;
    if (!meta.textContent) meta.textContent = [`${lessons} 课`,learning ? `在读 ${learning}` : ''].filter(Boolean).join(' · ');
    const summaryNode = group.querySelector(':scope > summary');
    group.append(courseResourceUI.collapseButton(()=>{group.open=false;summaryNode.focus();},`收起${summaryNode.firstElementChild.textContent}课程资料`));
  });
})();

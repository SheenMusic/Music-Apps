/* One shared layout for resource courses, private lessons and mixed enrolments.
   Only the name, the status and the course cards are visible; labels for screen readers stay hidden. */
(() => {
  const template=document.createElement('template');
  template.innerHTML=`
<main class="dashboard">
  <header class="dashboard-heading">
    <p class="dashboard-label visually-hidden">Learning Dashboard</p>
    <h1 class="public-title student-name" id="studentName"></h1>
    <span class="status-chip" id="learningStatus" role="status"></span>
    <a class="tool-pill" id="keyboardTool" href="/tools/keyboard/" target="_blank" rel="noopener noreferrer" hidden>虚拟键盘</a>
  </header>
  <section class="next-lesson glass" id="nextLesson" aria-label="下次上课" hidden></section>
  <section class="dashboard-section" aria-label="学习进度与课程资料">
    <ol class="course-list" id="courseList"></ol>
    <p class="practice-sync-note" hidden>从这里打开的练习，点「复制并提交结果」时，成绩会自动同步给老师。</p>
  </section>
  <noscript><p>请启用 JavaScript 以显示学习进度与课程资料。</p></noscript>
</main>`;
  template.content.querySelector('#studentName').textContent=studentData.studentName;
  document.body.append(template.content);
})();

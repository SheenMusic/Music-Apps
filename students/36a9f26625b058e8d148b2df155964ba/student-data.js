const studentData = {
  studentName: '张瀚文',
  courses: [
    {
      id: 'private-lesson-20261212',
      type: 'private-lesson',
      title: 'private lesson',
      status: 'active',
      accessEnabled: false,
      singleBooking: true,
      lessonPackage: {
        sessions: [
          {
            id: 'session-01',
            start: '2026-12-12T20:00:00+08:00',
            end: '2026-12-12T21:00:00+08:00',
            title: 'Perfect（Ed Sheeran）发音、节奏与英文歌练习方法',
            topics: ['《Perfect》发音与节奏｜英文歌练习方法｜转音'],
            details: [
              {
                heading: '一、跟节拍器慢练',
                items: [
                  '跟着节拍器，速度在 80–100 之间，按三拍子慢练。'
                ]
              },
              {
                heading: '二、英语发音',
                items: [
                  '注意区分长元音和短元音。',
                  '分清哪些短音节要弱化，哪些要强调。',
                  'Ghost note：有些音节不需要发得很实在，轻轻带过即可。'
                ]
              },
              {
                heading: '三、最关键：元音饱满，辅音短促',
                items: [
                  '元音一定要发得饱满，时值要拖够。',
                  '辅音尽可能占最短的时值，放到节拍的最末尾。',
                  '能连读的地方都尽量连读。'
                ]
              },
              {
                heading: '四、转音',
                items: [
                  '转音时可以用抖下巴的方式，并注意区分。'
                ]
              }
            ],
            homework: [
              '练习《Perfect》，把节奏和发音练到熟练，然后交录音给我。'
            ],
            materials: [
              {title: '《Perfect》板书笔记（PDF）', file: 'perfect-ed-sheeran.pdf'}
            ]
          }
        ]
      }
    }
  ],
  learningPeriods: []
};

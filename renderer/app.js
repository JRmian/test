/* ============================================
   主入口 — 串联所有模块，处理 UI 事件
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // ========== DOM 引用 ==========
  const countdownEl = document.getElementById('countdown');
  const phaseLabelEl = document.getElementById('phaseLabel');
  const sessionInfoEl = document.getElementById('sessionInfo');
  const progressRing = document.getElementById('progressRing');
  const progressDots = document.getElementById('progressDots');
  const startBtn = document.getElementById('startBtn');
  const resetBtn = document.getElementById('resetBtn');
  const pinBtn = document.getElementById('pinBtn');

  const taskInput = document.getElementById('taskInput');
  const addTaskBtn = document.getElementById('addTaskBtn');
  const taskList = document.getElementById('taskList');
  const tasksEmpty = document.getElementById('tasksEmpty');
  const tasksPanel = document.getElementById('tasksPanel');
  const statsPanel = document.getElementById('statsPanel');
  const taskCountEl = document.getElementById('taskCount');
  const taskDoneCountEl = document.getElementById('taskDoneCount');

  const todayPomodorosEl = document.getElementById('todayPomodoros');
  const todayMinutesEl = document.getElementById('todayMinutes');
  const totalTasksEl = document.getElementById('totalTasks');
  const weeklyChartEl = document.getElementById('weeklyChart');
  const statsEmpty = document.getElementById('statsEmpty');

  let pinned = false;

  // ========== 音效生成 (Web Audio API) ==========
  function playBellSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.15);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.15 + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.15);
        osc.stop(ctx.currentTime + i * 0.15 + 0.4);
      });
    } catch (e) {
      // 静默忽略音频错误
    }
  }

  // ========== 通知 ==========
  function notify(title, body) {
    if (window.electronAPI) {
      window.electronAPI.sendNotification(title, body);
    }
  }

  // ========== 格式化时间 ==========
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ========== 更新 UI ==========
  function updateTimerUI(state) {
    // 倒计时文字
    countdownEl.textContent = formatTime(state.remaining);

    // 阶段标签
    phaseLabelEl.textContent = state.phaseLabel;

    // 进度环
    const circumference = 2 * Math.PI * 90; // = 565.48
    const progress = 1 - (state.remaining / state.total);
    const offset = circumference * (1 - progress);
    progressRing.style.strokeDashoffset = offset;

    // 休息模式颜色
    if (state.isBreak) {
      progressRing.classList.add('break-mode');
    } else {
      progressRing.classList.remove('break-mode');
    }

    // 会话信息
    if (state.isBreak) {
      sessionInfoEl.textContent = `已完成 ${state.completedFocusCount} 个番茄`;
    } else {
      const round = Math.min(state.sessionCount + 1, 4);
      sessionInfoEl.textContent = `第 ${round} / 4 轮`;
    }

    // 按钮状态
    if (state.isRunning) {
      startBtn.innerHTML = '<span class="btn-icon">⏸</span> 暂停';
      startBtn.classList.add('btn-pause');
    } else {
      startBtn.innerHTML = '<span class="btn-icon">▶</span> 开始';
      startBtn.classList.remove('btn-pause');
    }

    // 进度圆点
    updateDots(state);
  }

  function updateDots(state) {
    const dots = progressDots.querySelectorAll('.dot');
    dots.forEach((dot, i) => {
      dot.classList.remove('active', 'break-mode');
      if (state.isBreak) {
        // 休息期间，已完成圆点变色
        if (i < state.completedFocusCount && i < 4) {
          dot.classList.add('active');
        }
        if (state.phase === 'long_break') {
          dot.classList.add('break-mode');
        }
      } else {
        if (i < state.sessionCount) {
          dot.classList.add('active');
        }
        if (i === state.sessionCount) {
          dot.classList.add('active'); // 当前进行中的
        }
      }
    });
  }

  function renderTasks() {
    const tasks = TaskManager.getTasks();
    const stats = TaskManager.getStats();

    taskCountEl.textContent = stats.total;
    taskDoneCountEl.textContent = stats.done;

    if (tasks.length === 0) {
      taskList.innerHTML = '';
      tasksEmpty.style.display = 'flex';
    } else {
      tasksEmpty.style.display = 'none';
      const activeId = TaskManager.getActiveTask()?.id;
      taskList.innerHTML = tasks.map(task => `
        <li class="task-item" data-id="${task.id}" style="${task.id === activeId ? 'outline: 2px solid var(--color-primary); outline-offset: 2px; border-radius: var(--radius);' : ''}">
          <span class="task-checkbox ${task.completed ? 'done' : ''}" data-action="toggle"></span>
          <span class="task-title ${task.completed ? 'done' : ''}">${escapeHtml(task.title)}</span>
          ${task.completedPomodoros > 0 ? `<span class="task-pomos">🍅×${task.completedPomodoros}</span>` : ''}
          <button class="task-delete" data-action="delete" title="删除">✕</button>
        </li>
      `).join('');
    }
  }

  function renderStats() {
    const today = StatsManager.getTodayStats();
    todayPomodorosEl.textContent = today.pomodoros;
    todayMinutesEl.textContent = today.minutes;
    totalTasksEl.textContent = today.completedTasks;

    StatsManager.renderChart(weeklyChartEl);

    if (today.pomodoros === 0) {
      statsEmpty.style.display = 'flex';
    } else {
      statsEmpty.style.display = 'none';
    }
  }

  function refreshActivePanel() {
    if (tasksPanel.classList.contains('active')) {
      renderTasks();
    }
    if (statsPanel.classList.contains('active')) {
      renderStats();
    }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ========== 事件处理 ==========

  // 开始/暂停
  startBtn.addEventListener('click', () => {
    const state = PomodoroTimer.getState();
    if (state.isRunning) {
      PomodoroTimer.pause();
    } else {
      PomodoroTimer.start();
    }
  });

  // 重置
  resetBtn.addEventListener('click', () => {
    PomodoroTimer.reset();
  });

  // 窗口置顶
  pinBtn.addEventListener('click', () => {
    pinned = !pinned;
    pinBtn.classList.toggle('pinned', pinned);
    if (window.electronAPI) {
      window.electronAPI.setAlwaysOnTop(pinned);
    }
  });

  // 添加任务
  function addNewTask() {
    const title = taskInput.value.trim();
    if (!title) return;
    TaskManager.addTask(title);
    taskInput.value = '';
    renderTasks();
  }
  addTaskBtn.addEventListener('click', addNewTask);
  taskInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addNewTask();
  });

  // 任务列表点击（事件委托）
  taskList.addEventListener('click', (e) => {
    const item = e.target.closest('.task-item');
    if (!item) return;
    const id = item.dataset.id;

    if (e.target.dataset.action === 'toggle' || e.target.classList.contains('task-checkbox')) {
      TaskManager.toggleTask(id);
      renderTasks();
    } else if (e.target.dataset.action === 'delete') {
      TaskManager.deleteTask(id);
      renderTasks();
    }
  });

  // 标签切换
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const targetId = btn.dataset.tab === 'tasks' ? 'tasksPanel' : 'statsPanel';
      document.getElementById(targetId).classList.add('active');
      refreshActivePanel();
    });
  });

  // 双击任务项关联番茄
  taskList.addEventListener('dblclick', (e) => {
    const item = e.target.closest('.task-item');
    if (!item) return;
    const id = item.dataset.id;
    // 切换活跃任务（再次双击取消关联）
    const currentActive = TaskManager.getActiveTask();
    TaskManager.setActiveTask(currentActive?.id === id ? null : id);
    renderTasks();
  });

  // ========== 定时器回调 ==========
  PomodoroTimer.onTick((state) => {
    updateTimerUI(state);
  });

  PomodoroTimer.onComplete((state) => {
    playBellSound();

    // lastCompletedPhase 是刚结束的阶段（phase 已切换到下一阶段）
    const justFinished = state.lastCompletedPhase || state.phase;
    const wasFocus = justFinished === 'focus';

    // 记录统计
    const duration = wasFocus
      ? PomodoroTimer.FOCUS_TIME
      : (justFinished === 'short_break' ? PomodoroTimer.SHORT_BREAK : PomodoroTimer.LONG_BREAK);
    StatsManager.recordSession(
      wasFocus ? 'focus' : 'break',
      duration
    );

    // 如果是专注完成，关联到当前活跃任务
    if (wasFocus) {
      const activeTask = TaskManager.getActiveTask();
      if (activeTask) {
        TaskManager.incrementTaskPomodoro(activeTask.id);
      }
    }

    // 桌面通知
    const title = wasFocus
      ? '🍅 专注时间结束！'
      : '☕ 休息时间结束！';
    const body = wasFocus
      ? '太棒了！休息一下吧。'
      : '休息好了，开始新的番茄吧！';
    notify(title, body);

    // 自动进入下一阶段
    PomodoroTimer.start();

    refreshActivePanel();
  });

  // ========== 初始化 ==========
  updateTimerUI(PomodoroTimer.getState());
  renderTasks();
  renderStats();
});

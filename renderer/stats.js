/* ============================================
   统计模块 — 日/周汇总 + 柱状图渲染
   ============================================ */

const StatsManager = (() => {
  const STORAGE_KEY = 'pomodoro_history';

  // 数据结构: { [dateString]: { sessions: [...], completedTasks: N } }
  let history = {};

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        history = JSON.parse(raw);
      }
    } catch (e) {
      history = {};
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (e) {
      console.error('Failed to save history:', e);
    }
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function recordSession(type, duration) {
    const key = todayKey();
    if (!history[key]) {
      history[key] = { sessions: [], completedTasks: 0 };
    }
    history[key].sessions.push({
      type,
      duration,
      timestamp: new Date().toISOString()
    });
    if (type === 'focus') {
      history[key].completedTasks++;
    }
    save();
  }

  function getTodayStats() {
    const key = todayKey();
    const dayData = history[key] || { sessions: [], completedTasks: 0 };
    const focusSessions = dayData.sessions.filter(s => s.type === 'focus');
    const focusMinutes = focusSessions.reduce((sum, s) => sum + s.duration, 0) / 60;
    return {
      pomodoros: focusSessions.length,
      minutes: Math.round(focusMinutes),
      completedTasks: dayData.completedTasks || 0
    };
  }

  function getWeeklyData() {
    const result = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayData = history[key] || { sessions: [], completedTasks: 0 };
      const count = dayData.sessions.filter(s => s.type === 'focus').length;
      const dayLabels = ['日', '一', '二', '三', '四', '五', '六'];
      result.push({
        date: key,
        label: dayLabels[d.getDay()],
        count
      });
    }
    return result;
  }

  function renderChart(container) {
    const data = getWeeklyData();
    const maxCount = Math.max(...data.map(d => d.count), 1);

    container.innerHTML = data.map(d => {
      const heightPercent = (d.count / maxCount) * 100;
      return `
        <div class="chart-bar-wrapper">
          <span class="chart-count">${d.count}</span>
          <div class="chart-bar" style="height:${Math.max(heightPercent, d.count > 0 ? 8 : 2)}%"></div>
          <span class="chart-label">${d.label}</span>
        </div>
      `;
    }).join('');
  }

  function clearHistory() {
    history = {};
    save();
  }

  // 初始化
  load();

  return {
    recordSession,
    getTodayStats,
    getWeeklyData,
    renderChart,
    clearHistory
  };
})();

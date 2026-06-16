/* ============================================
   任务管理 — 增删改 + localStorage 持久化
   ============================================ */

const TaskManager = (() => {
  const STORAGE_KEY = 'pomodoro_tasks';
  let tasks = [];
  let activeTaskId = null;

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        tasks = JSON.parse(raw);
      }
    } catch (e) {
      tasks = [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
      console.error('Failed to save tasks:', e);
    }
  }

  function getTasks() {
    return [...tasks];
  }

  function addTask(title) {
    const task = {
      id: generateId(),
      title: title.trim(),
      completed: false,
      estimatedPomodoros: 0,
      completedPomodoros: 0,
      createdAt: new Date().toISOString()
    };
    tasks.unshift(task);
    save();
    return task;
  }

  function deleteTask(id) {
    const index = tasks.findIndex(t => t.id === id);
    if (index !== -1) {
      tasks.splice(index, 1);
      if (activeTaskId === id) activeTaskId = null;
      save();
      return true;
    }
    return false;
  }

  function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      save();
    }
    return task;
  }

  function incrementTaskPomodoro(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completedPomodoros++;
      save();
    }
  }

  function setActiveTask(id) {
    activeTaskId = id;
  }

  function getActiveTask() {
    if (!activeTaskId) return null;
    return tasks.find(t => t.id === activeTaskId) || null;
  }

  function getStats() {
    const total = tasks.length;
    const done = tasks.filter(t => t.completed).length;
    const totalPomodoros = tasks.reduce((sum, t) => sum + t.completedPomodoros, 0);
    return { total, done, totalPomodoros };
  }

  // 初始化
  load();

  return {
    getTasks,
    addTask,
    deleteTask,
    toggleTask,
    incrementTaskPomodoro,
    setActiveTask,
    getActiveTask,
    getStats,
    save,
    load
  };
})();

/* ============================================
   番茄钟核心 — 状态机 + 倒计时
   ============================================ */

const PomodoroTimer = (() => {
  // 常量
  const FOCUS_TIME = 25 * 60;       // 25 分钟
  const SHORT_BREAK = 5 * 60;       // 5 分钟
  const LONG_BREAK = 15 * 60;       // 15 分钟
  const SESSIONS_BEFORE_LONG = 4;

  // 阶段枚举
  const Phase = {
    FOCUS: 'focus',
    SHORT_BREAK: 'short_break',
    LONG_BREAK: 'long_break'
  };

  const PhaseLabel = {
    focus: '专注时间',
    short_break: '短休息',
    long_break: '长休息'
  };

  // 状态
  let phase = Phase.FOCUS;
  let remaining = FOCUS_TIME;
  let total = FOCUS_TIME;
  let isRunning = false;
  let sessionCount = 0;        // 当前周期的第几个番茄 (0-based, 0-3 是专注)
  let completedFocusCount = 0; // 一共完成了几个专注番茄（不随周期重置）
  let lastCompletedPhase = null; // 上一轮完成的阶段类型
  let intervalId = null;

  // 回调
  let tickCallbacks = [];
  let completeCallbacks = [];

  function getPhaseDuration(p) {
    switch (p) {
      case Phase.FOCUS: return FOCUS_TIME;
      case Phase.SHORT_BREAK: return SHORT_BREAK;
      case Phase.LONG_BREAK: return LONG_BREAK;
    }
  }

  function getState() {
    return {
      phase,
      phaseLabel: PhaseLabel[phase],
      remaining,
      total,
      isRunning,
      sessionCount,       // 0-indexed, which of the 4 focus rounds
      completedFocusCount,
      isBreak: phase !== Phase.FOCUS,
      lastCompletedPhase  // 上一轮完成的是 'focus' | 'short_break' | 'long_break' | null
    };
  }

  function notifyTick() {
    const state = getState();
    tickCallbacks.forEach(cb => cb(state));
  }

  function notifyComplete() {
    const state = getState();
    completeCallbacks.forEach(cb => cb(state));
  }

  function tick() {
    if (!isRunning) return;

    remaining--;

    if (remaining <= 0) {
      // 记录刚完成的阶段类型
      lastCompletedPhase = phase;

      // 当前阶段完成，切换
      if (phase === Phase.FOCUS) {
        completedFocusCount++;
        sessionCount++;
        if (sessionCount >= SESSIONS_BEFORE_LONG) {
          phase = Phase.LONG_BREAK;
          sessionCount = 0;
        } else {
          phase = Phase.SHORT_BREAK;
        }
      } else {
        // 休息结束，进入下一轮专注
        phase = Phase.FOCUS;
      }

      total = getPhaseDuration(phase);
      remaining = total;
      isRunning = false;
      clearInterval(intervalId);
      intervalId = null;

      notifyTick();
      notifyComplete();
      return;
    }

    notifyTick();
  }

  function start() {
    if (isRunning) return;
    if (remaining <= 0) {
      // 如果当前阶段已结束，先进入下一阶段
      if (phase === Phase.FOCUS) {
        completedFocusCount++;
        sessionCount++;
        if (sessionCount >= SESSIONS_BEFORE_LONG) {
          phase = Phase.LONG_BREAK;
          sessionCount = 0;
        } else {
          phase = Phase.SHORT_BREAK;
        }
      } else {
        phase = Phase.FOCUS;
      }
      total = getPhaseDuration(phase);
      remaining = total;
    }
    isRunning = true;
    intervalId = setInterval(tick, 1000);
    notifyTick();
  }

  function pause() {
    if (!isRunning) return;
    isRunning = false;
    clearInterval(intervalId);
    intervalId = null;
    notifyTick();
  }

  function reset() {
    isRunning = false;
    clearInterval(intervalId);
    intervalId = null;
    phase = Phase.FOCUS;
    total = FOCUS_TIME;
    remaining = FOCUS_TIME;
    sessionCount = 0;
    completedFocusCount = 0;
    notifyTick();
  }

  function skip() {
    // 跳过当前阶段
    isRunning = false;
    clearInterval(intervalId);
    intervalId = null;
    if (phase === Phase.FOCUS) {
      sessionCount++;
      if (sessionCount >= SESSIONS_BEFORE_LONG) {
        phase = Phase.LONG_BREAK;
        sessionCount = 0;
      } else {
        phase = Phase.SHORT_BREAK;
      }
    } else {
      phase = Phase.FOCUS;
    }
    total = getPhaseDuration(phase);
    remaining = total;
    notifyTick();
  }

  function onTick(cb) { tickCallbacks.push(cb); }
  function onComplete(cb) { completeCallbacks.push(cb); }

  return {
    getState,
    start,
    pause,
    reset,
    skip,
    onTick,
    onComplete,
    FOCUS_TIME,
    SHORT_BREAK,
    LONG_BREAK,
    Phase
  };
})();


// ═══════════════════════════════════════════════════
//  STUDYVAULT PRO — FULL JAVASCRIPT ENGINE
// ═══════════════════════════════════════════════════

// ─── CRYPTO (SHA-256 via SubtleCrypto) ───────────
async function sha256(msg) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

// ─── STORAGE HELPERS ─────────────────────────────
const DB = {
  get: k => { try { return JSON.parse(localStorage.getItem('sv_'+k)); } catch(e){ return null; } },
  set: (k,v) => localStorage.setItem('sv_'+k, JSON.stringify(v)),
  del: k => localStorage.removeItem('sv_'+k)
};

// ─── STATE ───────────────────────────────────────
let currentUser = null;
let currentSubjectId = null;
let unlockCallback = null;
let pomodoroInterval = null;
let pomodoroRunning = false;
let pomodoroSecondsLeft = 25*60;
let pomodoroTotalSeconds = 25*60;
let pomodoroMode = 'work';
let pomodoroSessionsDone = 0;
let newParts = [];
let selectedEmoji = '📚';
let selectedColor = '#7c5cbf';
let editingSubjectId = null;
let editingLessonId = null;
let currentDetailTab = 'lessons';
let sortMode = 'default';
let searchQuery = '';
let notifications = [];
let currentTheme = 'dark';

// ─── CONSTANTS ───────────────────────────────────
const EMOJIS = ['📚','📖','✏️','🔬','🔭','🧪','🧬','🧮','📐','📏','🖥️','💻','📱','🎨','🎵','🎮','⚽','🏀','🌍','🗺️','📊','📈','🧠','💡','🔥','⚡','🌟','🏆','🎯','🚀','🌈','🦁','🐍','🦋','🌺','🍎','🍕','☕','🎓','📝'];
const COLORS = ['#7c5cbf','#22d3ee','#4ade80','#f87171','#fb923c','#f472b6','#a78bfa','#34d399','#fbbf24','#60a5fa','#e879f9','#f43f5e','#10b981','#3b82f6','#8b5cf6','#ec4899'];

const AVATARS = [
  '👨‍🎓','👩‍🎓','🧑‍🎓','👨‍💻','👩‍💻','🧑‍💻',
  '🦁','🐯','🐺','🦊','🐻','🐼','🦄','🐲','🦅','🦋',
  '🚀','⚡','🔥','💎','🌟','🏆','🎯','🧠',
  '😎','🤓','🧐','😤','🫡','😏','🤩','🥷',
  '🌙','☀️','🌈','❄️','🎭','🎪','🎨','🎵'
];

const THEME_DEFS = [
  { id:'dark', name:'الكون الداكن', colors:['#0f0f1a','#7c5cbf','#22d3ee'], icon:'🌌' },
  { id:'glass', name:'الزجاجي الشفاف', colors:['#0d1117','#58a6ff','#79c0ff'], icon:'💎' },
  { id:'light', name:'الضوء النهاري', colors:['#f0f0fa','#7c5cbf','#22d3ee'], icon:'☀️' },
  { id:'ocean', name:'المحيط العميق', colors:['#030d1a','#0ea5e9','#38bdf8'], icon:'🌊' },
  { id:'forest', name:'الغابة الخضراء', colors:['#050f05','#22c55e','#4ade80'], icon:'🌿' },
  { id:'sunset', name:'الغروب الجميل', colors:['#1a0510','#f43f5e','#fb7185'], icon:'🌅' },
  { id:'aurora', name:'الشفق القطبي', colors:['#040810','#06b6d4','#22d3ee'], icon:'✨' },
  { id:'royal', name:'الملكي الفاخر', colors:['#0c0510','#a855f7','#c084fc'], icon:'👑' },
];

const LEVELS = [
  { min:0, name:'مبتدئ 🌱', title:'مبتدئ' },
  { min:100, name:'متعلم 📚', title:'متعلم' },
  { min:300, name:'مجتهد ⚡', title:'مجتهد' },
  { min:600, name:'متقدم 🔥', title:'متقدم' },
  { min:1000, name:'محترف 🏆', title:'محترف' },
  { min:1500, name:'خبير 🧠', title:'خبير' },
  { min:2200, name:'أسطورة 🚀', title:'أسطورة' },
  { min:3000, name:'بطل 👑', title:'بطل' },
];

const ACHIEVEMENTS = [
  { id:'first_lesson', icon:'🎯', name:'أول خطوة', desc:'أكمل درسك الأول', xp:20, condition: u => getTotalCompletedLessons(u) >= 1 },
  { id:'ten_lessons', icon:'🔟', name:'عشرة دروس', desc:'أكمل 10 دروس', xp:50, condition: u => getTotalCompletedLessons(u) >= 10 },
  { id:'fifty_lessons', icon:'💯', name:'خمسون درساً', desc:'أكمل 50 درساً', xp:200, condition: u => getTotalCompletedLessons(u) >= 50 },
  { id:'first_subject', icon:'📚', name:'طالب نشيط', desc:'أضف أول مادة', xp:10, condition: u => getSubjects(u).length >= 1 },
  { id:'five_subjects', icon:'🗂️', name:'موسوعي', desc:'أضف 5 مواد', xp:50, condition: u => getSubjects(u).length >= 5 },
  { id:'streak_3', icon:'🔥', name:'على النار!', desc:'3 أيام متتالية', xp:30, condition: u => (u.streak||0) >= 3 },
  { id:'streak_7', icon:'⚡', name:'أسبوع متتالي', desc:'7 أيام متتالية', xp:100, condition: u => (u.streak||0) >= 7 },
  { id:'streak_30', icon:'🌟', name:'شهر من الجد', desc:'30 يوماً متتالياً', xp:500, condition: u => (u.streak||0) >= 30 },
  { id:'pomo_5', icon:'🍅', name:'بومودورو ماستر', desc:'5 جلسات Pomodoro', xp:40, condition: u => (u.totalPomoSessions||0) >= 5 },
  { id:'pomo_50', icon:'⏱️', name:'محارب الوقت', desc:'50 جلسة Pomodoro', xp:200, condition: u => (u.totalPomoSessions||0) >= 50 },
  { id:'level_3', icon:'📈', name:'تصاعد قوي', desc:'وصل للمستوى 3', xp:80, condition: u => getLevel(u.xp||0).level >= 3 },
  { id:'level_5', icon:'🏅', name:'محترف رسمي', desc:'وصل للمستوى 5', xp:200, condition: u => getLevel(u.xp||0).level >= 5 },
  { id:'full_subject', icon:'🎓', name:'أتممت مادة!', desc:'أكمل مادة بالكامل 100%', xp:150, condition: u => getSubjects(u).some(s=>getSubjectProgress(s)>=100) },
  { id:'night_owl', icon:'🦉', name:'بومة الليل', desc:'درّست بعد منتصف الليل', xp:30, condition: u => (u.nightOwl||false) },
  { id:'early_bird', icon:'🌅', name:'طائر الفجر', desc:'درّست قبل الساعة 6 صباحاً', xp:30, condition: u => (u.earlyBird||false) },
];

// ─── UTILITIES ───────────────────────────────────
function getUserKey(username) { return 'user_' + username; }

function loadUser(username) {
  return DB.get(getUserKey(username));
}

function saveUser(user) {
  DB.set(getUserKey(user.username), user);
}

function getSubjects(user) {
  return user.subjects || [];
}

function getSubjectById(user, id) {
  return (user.subjects||[]).find(s=>s.id===id);
}

function getTotalCompletedLessons(user) {
  return (user.subjects||[]).reduce((acc,s) =>
    acc + (s.lessons||[]).filter(l=>l.done).length, 0);
}

function getTotalLessons(user) {
  return (user.subjects||[]).reduce((acc,s) => acc + (s.lessons||[]).length, 0);
}

function getSubjectProgress(subject) {
  const lessons = subject.lessons||[];
  if (!lessons.length) return 0;
  return Math.round((lessons.filter(l=>l.done).length / lessons.length) * 100);
}

function getLevel(xp) {
  let level = 1;
  let levelData = LEVELS[0];
  for (let i = LEVELS.length-1; i >= 0; i--) {
    if (xp >= LEVELS[i].min) { level = i+1; levelData = LEVELS[i]; break; }
  }
  const nextMin = LEVELS[level] ? LEVELS[level].min : LEVELS[level-1].min + 1000;
  const prevMin = levelData.min;
  const progress = Math.min(100, Math.round(((xp - prevMin) / (nextMin - prevMin)) * 100));
  return { level, name: levelData.name, progress, xpToNext: nextMin - xp, currentMin: prevMin, nextMin };
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2,5);
}

function formatDate(d) {
  return new Date(d).toLocaleDateString('ar-SA');
}

function getToday() {
  return new Date().toISOString().split('T')[0];
}

function getDayOfWeek() {
  const days = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  return days[new Date().getDay()];
}

function getHour() { return new Date().getHours(); }

// ─── AUTH ─────────────────────────────────────────
function switchAuthTab(tab) {
  document.getElementById('loginForm').classList.toggle('hidden', tab!=='login');
  document.getElementById('registerForm').classList.toggle('hidden', tab!=='register');
  document.querySelectorAll('.auth-tab').forEach((t,i)=>{
    t.classList.toggle('active', (i===0&&tab==='login')||(i===1&&tab==='register'));
  });
  document.getElementById('authError').style.display='none';
  // Reset image upload state when switching to register tab
  if (tab === 'register') {
    regImageData = null;
    const emoji = document.getElementById('regAvatarEmoji');
    const preview = document.getElementById('regAvatarPreview');
    if (emoji) { emoji.style.display = ''; emoji.textContent = '👤'; }
    if (preview) { preview.style.display = 'none'; preview.src = ''; }
    const inp = document.getElementById('regImageInput');
    if (inp) inp.value = '';
  }
}

async function login() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('authError');

  if (!username || !password) {
    showAuthError('يرجى ملء جميع الحقول'); return;
  }

  const user = loadUser(username);
  if (!user) { showAuthError('المستخدم غير موجود'); return; }

  const hashed = await sha256(password);
  if (user.passwordHash !== hashed) {
    user.failedAttempts = (user.failedAttempts||0) + 1;
    if (user.failedAttempts >= 5) {
      user.lockedUntil = Date.now() + 5*60*1000;
      saveUser(user);
      showAuthError('تم قفل الحساب 5 دقائق بسبب محاولات فاشلة متعددة'); return;
    }
    saveUser(user);
    showAuthError(`كلمة المرور خاطئة (${user.failedAttempts}/5 محاولات)`); return;
  }

  if (user.lockedUntil && Date.now() < user.lockedUntil) {
    const mins = Math.ceil((user.lockedUntil-Date.now())/60000);
    showAuthError(`الحساب مقفل، انتظر ${mins} دقيقة`); return;
  }

  user.failedAttempts = 0;
  user.lastLogin = new Date().toISOString();
  updateStreak(user);
  saveUser(user);
  DB.set('lastSession', user.username);
  startApp(user);
}

async function register() {
  const fullname = document.getElementById('regFullname').value.trim();
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const birthday = document.getElementById('regBirthday').value;
  const gender = document.getElementById('regGender').value;
  const nationality = document.getElementById('regNationality').value;

  if (!fullname||!username||!password) { showAuthError('يرجى ملء الحقول الإلزامية'); return; }
  if (password.length < 6) { showAuthError('كلمة المرور يجب أن تكون 6 أحرف على الأقل'); return; }
  if (loadUser(username)) { showAuthError('اسم المستخدم مستخدم بالفعل'); return; }
  if (!/^[a-zA-Z0-9_\u0600-\u06FF]+$/.test(username)) { showAuthError('اسم المستخدم يحتوي على رموز غير مسموح بها'); return; }

  const hashed = await sha256(password);
  const user = {
    username, fullname, passwordHash: hashed,
    birthday, gender, nationality,
    avatar: null,
    avatarData: regImageData || null,
    createdAt: new Date().toISOString(),
    lastLogin: new Date().toISOString(),
    xp: 0, streak: 0, lastStudyDate: null,
    subjects: [], achievements: [],
    pomodoroSessions: {}, totalPomoSessions: 0,
    activityLog: {}, weeklyXP: {},
    notifications: [],
    settings: { theme:'dark', notifications:true, sounds:true, autoSchedule:true },
    failedAttempts: 0,
  };

  saveUser(user);
  showToast('✅', 'تم إنشاء حسابك بنجاح!');
  setTimeout(()=>switchAuthTab('login'), 800);
}

function showAuthError(msg) {
  const el = document.getElementById('authError');
  el.textContent = msg; el.style.display='block';
}

function checkPwStrength(pw) {
  const bar = document.getElementById('pwBar');
  let strength = 0;
  if (pw.length >= 6) strength++;
  if (pw.length >= 10) strength++;
  if (/[A-Z]/.test(pw)) strength++;
  if (/[0-9]/.test(pw)) strength++;
  if (/[^A-Za-z0-9]/.test(pw)) strength++;
  const colors = ['','#f87171','#fb923c','#fbbf24','#4ade80','#22d3ee'];
  const widths = ['0%','20%','40%','60%','80%','100%'];
  bar.style.width = widths[strength];
  bar.style.background = colors[strength] || '#7c5cbf';
}

function logout() {
  if (!confirm('هل تريد تسجيل الخروج؟')) return;
  stopPomodoro();
  DB.del('lastSession');
  currentUser = null;
  document.getElementById('app').style.display = 'none';
  document.getElementById('authScreen').style.display = 'flex';
  document.getElementById('loginUsername').value = '';
  document.getElementById('loginPassword').value = '';
}

// ─── STREAK ──────────────────────────────────────
function updateStreak(user) {
  const today = getToday();
  if (user.lastStudyDate === today) return;
  const yesterday = new Date(Date.now()-86400000).toISOString().split('T')[0];
  if (user.lastStudyDate === yesterday) {
    user.streak = (user.streak||0) + 1;
  } else if (user.lastStudyDate !== today) {
    user.streak = 1;
  }
  user.lastStudyDate = today;
  if (!user.activityLog) user.activityLog = {};
  user.activityLog[today] = (user.activityLog[today]||0) + 1;

  const h = getHour();
  if (h >= 0 && h < 4) user.nightOwl = true;
  if (h >= 4 && h < 6) user.earlyBird = true;
}

// ─── XP SYSTEM ───────────────────────────────────
function addXP(amount, reason) {
  if (!currentUser) return;
  const prevLevel = getLevel(currentUser.xp||0);
  currentUser.xp = (currentUser.xp||0) + amount;
  const today = getToday();
  if (!currentUser.weeklyXP) currentUser.weeklyXP = {};
  currentUser.weeklyXP[today] = (currentUser.weeklyXP[today]||0) + amount;
  if (!currentUser.activityLog) currentUser.activityLog = {};
  currentUser.activityLog[today] = (currentUser.activityLog[today]||0) + 1;

  const newLevel = getLevel(currentUser.xp);
  if (newLevel.level > prevLevel.level) {
    showLevelUp(newLevel.level, newLevel.name);
  }
  saveUser(currentUser);
  checkAchievements();
  refreshTopbar();
  showToast('⚡', `+${amount} XP — ${reason}`);
}

// ─── APP START ────────────────────────────────────
function startApp(user) {
  currentUser = user;
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.getElementById('app').style.flexDirection = 'column';

  applyTheme(user.settings?.theme || 'dark');
  buildEmojiGrid();
  buildColorGrid();
  buildPomoSessions();
  refreshTopbar();
  navigateTo('dashboard');
  checkDailyNotifications();
}

function applyTheme(theme) {
  currentTheme = theme;
  const themeIcons = { dark:'🌌', glass:'💎', light:'☀️', ocean:'🌊', forest:'🌿', sunset:'🌅', aurora:'✨', royal:'👑' };
  document.documentElement.setAttribute('data-theme', theme !== 'dark' ? theme : '');
  const btn = document.getElementById('themeBtn');
  if (btn) btn.innerHTML = `<span style="font-size:16px">${themeIcons[theme]||'🌌'}</span>`;
}

function toggleTheme() {
  const themes = ['dark','glass','light','ocean','forest','sunset','aurora','royal'];
  const idx = themes.indexOf(currentTheme);
  const newTheme = themes[(idx+1)%themes.length];
  applyTheme(newTheme);
  if (currentUser) {
    if (!currentUser.settings) currentUser.settings = {};
    currentUser.settings.theme = newTheme;
    saveUser(currentUser);
  }
  showToast('🎨', `تم تطبيق ثيم: ${newTheme}`);
}

// ─── NAVIGATION ───────────────────────────────────
function navigateTo(page) {
  // Hide subject detail
  document.getElementById('subjectDetail').style.display = 'none';
  document.getElementById('subjectDetail').classList.remove('active');

  // Hide all pages
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));

  // Show requested page
  const pageEl = document.getElementById('page' + page.charAt(0).toUpperCase() + page.slice(1));
  if (pageEl) pageEl.classList.add('active');

  // Update nav
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-btn').forEach(n=>n.classList.remove('active'));

  // Render page content
  const renders = {
    dashboard: renderDashboard,
    subjects: renderSubjects,
    achievements: renderAchievements,
    analytics: renderAnalytics,
    profile: renderProfile,
    settings: renderSettings,
    schedule: renderSchedule,
    pomodoro: renderPomodoro,
  };
  if (renders[page]) renders[page]();
  hideNotifPanel();
}

// ─── TOPBAR REFRESH ───────────────────────────────
function refreshTopbar() {
  if (!currentUser) return;
  const u = currentUser;
  const lv = getLevel(u.xp||0);

  document.getElementById('userNameTop').textContent = u.fullname?.split(' ')[0] || u.username;
  document.getElementById('userLevelTop').textContent = `LVL ${lv.level}`;
  // Avatar — real image or fallback emoji/letter
  const avatarEl = document.getElementById('userAvatarTop');
  if (avatarEl) {
    if (u.avatarData) {
      avatarEl.innerHTML = `<img src="${u.avatarData}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9px">`;
    } else {
      avatarEl.innerHTML = `<span style="font-size:18px">${u.avatar || (u.fullname||u.username||'?')[0]}</span>`;
    }
  }
  document.getElementById('xpBarTop').style.width = lv.progress + '%';
  document.getElementById('sidebarStreakNum').textContent = u.streak||0;
  document.getElementById('subjectCountBadge').textContent = (u.subjects||[]).length;

  // Notifications
  const notifCount = (u.notifications||[]).filter(n=>!n.read).length;
  const badge = document.getElementById('notifBadge');
  if (notifCount > 0) { badge.style.display='flex'; badge.textContent=notifCount; }
  else badge.style.display='none';
}

// ─── DASHBOARD ────────────────────────────────────
function renderDashboard() {
  if (!currentUser) return;
  const u = currentUser;

  // Welcome
  const h = getHour();
  const greetings = {
    morning: { text:'صباح الخير', emoji:'🌅', color:'var(--gold)' },
    afternoon: { text:'مساء الخير', emoji:'🌤️', color:'var(--cyan)' },
    evening: { text:'مساء النور', emoji:'🌙', color:'var(--accent2)' },
    night: { text:'سهران يا نجم!', emoji:'⭐', color:'var(--pink)' }
  };
  const grKey = h<6?'night':h<12?'morning':h<17?'afternoon':'evening';
  const gr = greetings[grKey];
  const firstName = u.fullname?.split(' ')[0] || u.username;
  const avatar = u.avatarData ? '' : (u.avatar || '👤');
  const wn = document.getElementById('dashWelcomeName');
  if (wn) wn.innerHTML = `
    <span style="font-size:clamp(16px,3.5vw,22px);opacity:0.7;font-weight:400">${gr.text}</span><br>
    <span style="font-size:clamp(24px,5vw,40px);font-weight:900;background:linear-gradient(135deg,var(--white),${gr.color});-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">
      ${u.avatarData ? '' : avatar} ${firstName}!
    </span>
  `;
  const dd = document.getElementById('dashDate');
  if (dd) dd.textContent = `${gr.emoji}  ${getDayOfWeek()} — ${new Date().toLocaleDateString('ar-SA', {year:'numeric',month:'long',day:'numeric'})}`;
  
  const MOTIVATIONAL = [
    '✨ العلم نور يضيء الطريق','🚀 النجاح رحلة وليس وجهة','💪 الجهد اليوم راحة الغد',
    '🏆 من جدّ وجد','🌟 لا حدود لما يمكنك تحقيقه','🔑 الاستمرارية مفتاح النجاح',
    '💎 أنت أقوى مما تظن','🎯 ركّز وستصل','🌅 اليوم أفضل من الأمس',
    '📚 كل درس يقربك من هدفك',
  ];
  const qEl = document.getElementById('dashMotivation');
  if (qEl) qEl.textContent = MOTIVATIONAL[Math.floor(Math.random()*MOTIVATIONAL.length)];

  // Level
  const lv = getLevel(u.xp||0);
  const circumference = 238.76;
  const offset = circumference - (lv.progress/100)*circumference;
  const circle = document.getElementById('levelCircle');
  if (circle) { circle.style.strokeDashoffset = circumference; setTimeout(()=>circle.style.strokeDashoffset=offset, 100); }
  document.getElementById('levelNum').textContent = lv.level;
  document.getElementById('levelTitle').textContent = lv.name;
  document.getElementById('levelDesc').textContent = lv.xpToNext > 0 ? `${lv.xpToNext} XP للمستوى التالي` : 'أعلى مستوى! 🏆';
  const xpBar = document.getElementById('xpProgressBar');
  if (xpBar) { xpBar.style.width='0%'; setTimeout(()=>xpBar.style.width=lv.progress+'%',200); }
  document.getElementById('xpLabel').textContent = `${u.xp||0} / ${lv.nextMin} XP`;

  // Badges in level card
  const earnedIds = (u.achievements||[]);
  const badgesRow = document.getElementById('earnedBadgesRow');
  if (badgesRow) {
    badgesRow.innerHTML = ACHIEVEMENTS.slice(0,8).map(a=>`
      <div class="badge-item ${earnedIds.includes(a.id)?'earned':'locked'}" title="${a.name}">
        ${a.icon}
        <div class="badge-tooltip">${a.name}</div>
      </div>
    `).join('');
  }

  // Stats
  const completed = getTotalCompletedLessons(u);
  const total = getTotalLessons(u);
  const todayXP = (u.weeklyXP||{})[getToday()]||0;
  // Animated count-up for XP
  const xpEl = document.getElementById('dashXP');
  if (xpEl) {
    const target = u.xp||0;
    const start = parseInt(xpEl.textContent.replace(/,/g,''))||0;
    if (start !== target) {
      let cur = start; const step = Math.max(1, Math.ceil((target-start)/30));
      const timer = setInterval(()=>{
        cur = Math.min(cur+step, target);
        xpEl.textContent = cur.toLocaleString();
        if (cur>=target) clearInterval(timer);
      }, 30);
    } else { xpEl.textContent = target.toLocaleString(); }
  }
  document.getElementById('dashXPChange').innerHTML = `<i class="fa fa-arrow-up"></i> اليوم: +${todayXP} XP`;
  document.getElementById('dashStreak').textContent = u.streak||0;
  document.getElementById('dashStreakMsg').textContent = (u.streak||0)>=3 ? `🔥 ${u.streak} أيام قوية!` : 'حافظ على الاستمرارية!';
  document.getElementById('dashLessons').textContent = completed;
  document.getElementById('dashTotalLessons').textContent = total;
  document.getElementById('dashPomoSessions').textContent = u.totalPomoSessions||0;
  document.getElementById('dashStudyHours').textContent = (((u.totalPomoSessions||0)*25)/60).toFixed(1);

  // Last lesson widget
  let lastLesson = null, lastSubject = null;
  (u.subjects||[]).forEach(s=>(s.lessons||[]).forEach(l=>{
    if(!lastLesson || l.updatedAt > (lastLesson.updatedAt||'')) { lastLesson=l; lastSubject=s; }
  }));
  if (lastLesson && lastSubject) {
    document.getElementById('lastLessonTitle').textContent = lastLesson.name;
    document.getElementById('lastLessonSub').textContent = `${lastSubject.name} — ${lastLesson.done?'✅ مكتمل':'🔵 جارٍ الدراسة'}`;
    document.getElementById('lastLessonWidget').onclick = ()=>openSubjectDetail(lastSubject.id);
    document.getElementById('lastLessonWidget').style.borderColor = lastSubject.color||'rgba(124,92,191,0.3)';
  }

  // Heatmap
  buildHeatmap();

  // Weekly bars
  buildWeeklyBars();

  // Quick subjects list
  renderQuickSubjects();

  // Daily challenge
  updateDailyChallenge();
}

function updateDailyChallenge() {
  if (!currentUser) return;
  const todayKey = getToday();
  const todayDone = (currentUser.activityLog||{})[todayKey] || 0;
  const target = 3;
  const pct = Math.min(100, Math.round((todayDone / target) * 100));

  const bar = document.getElementById('dailyChallengeBar');
  const sub = document.getElementById('dailyChallengeSub');
  const title = document.getElementById('dailyChallengeTitle');
  const card = document.getElementById('dailyChallengeCard');

  if (bar) setTimeout(() => bar.style.width = pct + '%', 200);
  if (sub) sub.textContent = `${todayDone} / ${target} درس`;
  if (todayDone >= target) {
    if (title) title.textContent = '✅ أنجزت التحدي! أنت رائع!';
    if (card) {
      card.style.borderColor = 'rgba(74,222,128,0.3)';
      card.style.background = 'linear-gradient(135deg, rgba(74,222,128,0.08), rgba(34,211,238,0.06))';
    }
  }
}

function buildHeatmap() {
  const grid = document.getElementById('heatmapGrid');
  if (!grid) return;
  const activity = currentUser?.activityLog||{};
  const today = new Date();
  const weeks = 26;
  let html = '';
  let totalActiveDays = 0;
  for (let w = weeks-1; w >= 0; w--) {
    html += '<div class="heatmap-col">';
    for (let d = 6; d >= 0; d--) {
      const date = new Date(today);
      date.setDate(today.getDate() - (w*7+d));
      const key = date.toISOString().split('T')[0];
      const count = activity[key]||0;
      const level = count===0?0:count<3?1:count<6?2:count<10?3:4;
      if (level>0) totalActiveDays++;
      html += `<div class="heatmap-cell" data-level="${level}" title="${key}: ${count} نشاط"></div>`;
    }
    html += '</div>';
  }
  grid.innerHTML = html;
  document.getElementById('heatmapTotalDays').textContent = totalActiveDays + ' يوم نشاط';
}

function buildWeeklyBars() {
  const container = document.getElementById('weeklyBars');
  if (!container) return;
  const weeklyXP = currentUser?.weeklyXP||{};
  const days = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const today = new Date();
  let html = '';
  let maxXP = 1;
  const vals = [];
  for (let i=6; i>=0; i--) {
    const d = new Date(today); d.setDate(today.getDate()-i);
    const key = d.toISOString().split('T')[0];
    const xp = weeklyXP[key]||0;
    vals.push({xp, day:days[d.getDay()]});
    if (xp>maxXP) maxXP=xp;
  }
  vals.forEach(v=>{
    const h = Math.max(4, Math.round((v.xp/maxXP)*80));
    html += `<div class="mini-bar" style="height:${h}px" title="${v.xp} XP">
      <div class="mini-bar-label">${v.day.slice(0,3)}</div>
    </div>`;
  });
  container.innerHTML = html;
  // animate
  setTimeout(()=>{
    container.querySelectorAll('.mini-bar').forEach((b,i)=>{
      const target = b.style.height;
      b.style.height='4px';
      setTimeout(()=>b.style.height=target, i*80);
    });
  },100);
}

function renderQuickSubjects() {
  const container = document.getElementById('quickSubjectsList');
  if (!container) return;
  const subjects = currentUser?.subjects||[];
  if (!subjects.length) {
    container.innerHTML=`<div class="empty-state" style="padding:30px">
      <div class="empty-icon">📚</div><div class="empty-title">لا توجد مواد بعد</div>
      <div class="empty-text">أضف مادتك الأولى من قسم "موادي"</div>
    </div>`;
    return;
  }
  container.innerHTML = subjects.slice(0,5).map(s=>{
    const pct = getSubjectProgress(s);
    return `<div style="display:flex;align-items:center;gap:14px;padding:12px;background:var(--bg2);border-radius:10px;cursor:pointer" onclick="openSubjectDetail('${s.id}')">
      <div style="width:40px;height:40px;border-radius:12px;background:${s.color}22;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">${s.emoji||'📚'}</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:600;color:var(--white);margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.name}</div>
        <div style="height:6px;background:var(--border);border-radius:3px;overflow:hidden">
          <div style="height:100%;width:${pct}%;background:${s.color};border-radius:3px;transition:width 1s ease"></div>
        </div>
      </div>
      <div style="font-family:var(--mono);font-size:14px;font-weight:700;color:${s.color};flex-shrink:0">${pct}%</div>
    </div>`;
  }).join('');
}

// ─── SUBJECTS ─────────────────────────────────────
function renderSubjects() {
  if (!currentUser) return;
  const subjects = filterAndSortSubjects();
  const grid = document.getElementById('subjectsGrid');
  if (!subjects.length) {
    grid.innerHTML=`<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-icon">📚</div>
      <div class="empty-title">لا توجد مواد</div>
      <div class="empty-text">${searchQuery?'لا توجد نتائج للبحث':'ابدأ بإضافة مادتك الأولى!'}</div>
    </div>`;
    return;
  }

  grid.innerHTML = subjects.map(s=>{
    const pct = getSubjectProgress(s);
    const lessons = s.lessons||[];
    const done = lessons.filter(l=>l.done).length;
    const circumference = 151.27;
    const offset = circumference - (pct/100)*circumference;
    const isLocked = s.lockHash && !s.unlocked;
    return `
    <div class="subject-card" id="card_${s.id}" draggable="true"
      ondragstart="dragStart(event,'${s.id}')"
      ondragover="dragOver(event)"
      ondrop="dragDrop(event,'${s.id}')"
      ondragleave="dragLeave(event)"
      onclick="handleSubjectClick('${s.id}')">
      <div class="subject-color-bar" style="background:${s.color}"></div>
      ${isLocked?`<div class="lock-badge"><i class="fa fa-lock"></i></div>`:''}
      <div class="subject-header">
        <div class="subject-top">
          <div class="subject-icon-wrap" style="background:${s.color}22">${s.emoji||'📚'}</div>
          <div class="subject-actions" onclick="event.stopPropagation()">
            <div class="subject-action-btn" onclick="openEditSubjectModal('${s.id}')" title="تعديل">✏️</div>
            <div class="subject-action-btn danger" onclick="deleteSubject('${s.id}')" title="حذف">🗑️</div>
          </div>
        </div>
        <div class="subject-name">${s.name}</div>
        ${s.description?`<div class="subject-desc">${s.description}</div>`:''}
        <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
          ${s.lockHash?'<span style="font-size:11px;background:rgba(245,200,66,0.15);color:var(--gold);padding:2px 8px;border-radius:10px">🔒 محمية</span>':''}
          <span style="font-size:11px;background:rgba(124,92,191,0.15);color:var(--accent2);padding:2px 8px;border-radius:10px">⚡ ${s.xp||0} XP</span>
        </div>
      </div>
      <div class="subject-xp-bar">
        <div class="subject-xp-fill" style="width:${pct}%;background:${s.color}"></div>
      </div>
      <div class="subject-footer">
        <div class="circ-progress">
          <svg viewBox="0 0 54 54">
            <defs>
              <linearGradient id="cg_${s.id}" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${s.color}"/>
                <stop offset="100%" stop-color="${s.color}88"/>
              </linearGradient>
            </defs>
            <circle class="circ-bg" cx="27" cy="27" r="24"/>
            <circle class="circ-fill" cx="27" cy="27" r="24"
              stroke="url(#cg_${s.id})"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${circumference}"
              id="circ_${s.id}"/>
          </svg>
          <div class="circ-text">
            <div class="circ-pct" style="color:${s.color}">${pct}%</div>
            <div class="circ-sub">تقدم</div>
          </div>
        </div>
        <div class="subject-stats">
          <div class="subject-stat-item">📖 <strong>${done}</strong> / ${lessons.length} درس</div>
          <div class="subject-stat-item">📅 <strong>${s.totalLessons||lessons.length||0}</strong> درس كلي</div>
          <div class="subject-stat-item">🕐 <strong>${formatDate(s.createdAt)}</strong></div>
        </div>
      </div>
    </div>`;
  }).join('');

  // Animate circles
  setTimeout(()=>{
    subjects.forEach(s=>{
      const pct = getSubjectProgress(s);
      const c = document.getElementById('circ_'+s.id);
      if (c) c.style.strokeDashoffset = 151.27-(pct/100)*151.27;
    });
  },100);

  document.getElementById('subjectsSubtitle').textContent =
    `${subjects.length} مادة — ${getTotalCompletedLessons(currentUser)} درس مكتمل من ${getTotalLessons(currentUser)}`;
}

function filterAndSortSubjects() {
  let subs = [...(currentUser?.subjects||[])];
  if (searchQuery) subs = subs.filter(s=>s.name.toLowerCase().includes(searchQuery.toLowerCase())||s.description?.toLowerCase().includes(searchQuery.toLowerCase()));
  if (sortMode==='progress') subs.sort((a,b)=>getSubjectProgress(b)-getSubjectProgress(a));
  else if (sortMode==='name') subs.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  else if (sortMode==='xp') subs.sort((a,b)=>(b.xp||0)-(a.xp||0));
  return subs;
}

function filterSubjects(q) { searchQuery=q; renderSubjects(); }
function setSortMode(mode, btn) {
  sortMode=mode;
  document.querySelectorAll('.sort-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderSubjects();
}

// ─── SUBJECT DETAIL ───────────────────────────────
function handleSubjectClick(id) {
  const subject = getSubjectById(currentUser, id);
  if (!subject) return;
  if (subject.lockHash && !subject.unlocked) {
    unlockCallback = ()=>openSubjectDetail(id);
    document.getElementById('unlockPwInput').value='';
    document.getElementById('unlockError').style.display='none';
    document.getElementById('unlockModal').classList.remove('hidden');
    document.getElementById('unlockModal')._subjectId = id;
  } else {
    openSubjectDetail(id);
  }
}

async function unlockSubject() {
  const pw = document.getElementById('unlockPwInput').value;
  const id = document.getElementById('unlockModal')._subjectId;
  const subject = getSubjectById(currentUser, id);
  if (!subject) return;
  const h = await sha256(pw);
  if (h !== subject.lockHash) {
    document.getElementById('unlockError').textContent='كلمة المرور خاطئة';
    document.getElementById('unlockError').style.display='block';
    return;
  }
  subject.unlocked = true;
  closeModal('unlockModal');
  openSubjectDetail(id);
}

function openSubjectDetail(id) {
  currentSubjectId = id;
  const subject = getSubjectById(currentUser, id);
  if (!subject) return;

  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  const detail = document.getElementById('subjectDetail');
  detail.style.display='block'; detail.classList.add('active');
  currentDetailTab = 'lessons';

  // Reset detail tabs
  document.querySelectorAll('#detailTabs .sort-btn').forEach((b,i)=>b.classList.toggle('active',i===0));
  ['Lessons','Notes','Quiz','Stats'].forEach(t=>{ const el=document.getElementById('detailTab'+t); if(el)el.classList.toggle('hidden',t!=='Lessons'); });

  renderSubjectDetail(subject);
  renderLessons(subject);
}

function renderSubjectDetail(subject) {
  const pct = getSubjectProgress(subject);
  const done = (subject.lessons||[]).filter(l=>l.done).length;
  const header = document.getElementById('detailHeader');
  header.innerHTML = `
    <div class="detail-icon" style="background:${subject.color}22">${subject.emoji||'📚'}</div>
    <div class="detail-info" style="flex:1">
      <div class="detail-name">${subject.name}</div>
      ${subject.description?`<div class="detail-meta">${subject.description}</div>`:''}
      <div class="detail-stats">
        <div class="detail-stat"><div class="detail-stat-val" style="color:${subject.color}">${pct}%</div><div class="detail-stat-lbl">التقدم</div></div>
        <div class="detail-stat"><div class="detail-stat-val">${done}</div><div class="detail-stat-lbl">مكتمل</div></div>
        <div class="detail-stat"><div class="detail-stat-val">${(subject.lessons||[]).length}</div><div class="detail-stat-lbl">درس</div></div>
        <div class="detail-stat"><div class="detail-stat-val" style="color:var(--gold)">⚡${subject.xp||0}</div><div class="detail-stat-lbl">XP</div></div>
      </div>
    </div>
    <div class="detail-actions">
      <button class="btn-sm btn-outline" onclick="openEditSubjectModal('${subject.id}')"><i class="fa fa-edit"></i> تعديل</button>
      <button class="btn-sm btn-accent" onclick="enterFocusModeWithSubject('${subject.id}')"><i class="fa fa-eye-slash"></i> تركيز</button>
    </div>
  `;
}

function closeSubjectDetail() {
  const detail = document.getElementById('subjectDetail');
  detail.style.display='none'; detail.classList.remove('active');
  navigateTo('subjects');
  currentSubjectId = null;
}

function switchDetailTab(tab, btn) {
  currentDetailTab = tab;
  document.querySelectorAll('#detailTabs .sort-btn').forEach(b=>b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  ['Lessons','Notes','Quiz','Stats'].forEach(t=>{
    const el=document.getElementById('detailTab'+t);
    if(el) el.classList.toggle('hidden', t.toLowerCase()!==tab);
  });
  const subject = getSubjectById(currentUser, currentSubjectId);
  if (!subject) return;
  if (tab==='notes') {
    document.getElementById('subjectNotesArea').value = subject.notes||'';
  } else if (tab==='quiz') {
    renderSubjectQuiz(subject);
  } else if (tab==='stats') {
    renderSubjectStats(subject);
  }
}

function saveSubjectNotes() {
  const subject = getSubjectById(currentUser, currentSubjectId);
  if (!subject) return;
  subject.notes = document.getElementById('subjectNotesArea').value;
  saveUser(currentUser);
}

// ─── LESSONS ──────────────────────────────────────
function renderLessons(subject) {
  const container = document.getElementById('lessonsList');
  if (!subject || !container) return;
  const lessons = subject.lessons||[];
  if (!lessons.length) {
    container.innerHTML=`<div class="empty-state"><div class="empty-icon">📖</div><div class="empty-title">لا توجد دروس بعد</div><div class="empty-text">أضف أول درس لهذه المادة</div></div>`;
    return;
  }
  container.innerHTML = lessons.map((l,i)=>{
    const diffClass = l.difficulty==='easy'?'diff-easy':l.difficulty==='hard'?'diff-hard':'diff-medium';
    const diffText = l.difficulty==='easy'?'سهل':l.difficulty==='hard'?'صعب':'متوسط';
    const xpVal = l.difficulty==='easy'?10:l.difficulty==='hard'?30:20;
    const partsHtml = (l.parts||[]).length ? `
      <div class="parts-list">
        <div style="font-size:12px;color:var(--text2);margin-bottom:4px">الأجزاء:</div>
        ${(l.parts||[]).map((p,pi)=>`
          <div class="part-item">
            <div class="part-check ${p.done?'done':''}" onclick="togglePart('${subject.id}','${l.id}',${pi})">
              ${p.done?'✓':''}
            </div>
            <span style="${p.done?'text-decoration:line-through;color:var(--text2)':''}">${p.text}</span>
          </div>
        `).join('')}
      </div>` : '';
    return `
    <div class="lesson-item ${l.done?'done':''}" id="lesson_${l.id}">
      <div class="lesson-row" onclick="toggleLessonExpand('${l.id}')">
        <div class="lesson-check" onclick="event.stopPropagation();completeLessonToggle('${subject.id}','${l.id}')">
          ${l.done?'✓':''}
        </div>
        <div class="lesson-info">
          <div class="lesson-name" style="${l.done?'text-decoration:line-through;color:var(--text2)':''}">${l.name}</div>
          <div class="lesson-meta">
            <span class="diff-badge ${diffClass}">${diffText}</span>
            <span class="lesson-xp">⚡ ${xpVal} XP</span>
            ${l.link?`<span onclick="event.stopPropagation();toggleLinkPreview('${l.id}')" style="color:var(--cyan);font-size:12px;cursor:pointer;background:rgba(34,211,238,0.1);border:1px solid rgba(34,211,238,0.2);border-radius:6px;padding:2px 8px">🎬 رابط</span>`:''}
            ${l.parts?.length?`<span style="color:var(--text2);font-size:12px">📎 ${l.parts.filter(p=>p.done).length}/${l.parts.length}</span>`:''}
          </div>
        </div>
        <i class="fa fa-chevron-down lesson-expand" style="color:var(--text2);font-size:13px"></i>
      </div>
      <div class="lesson-details">
        ${partsHtml}
        ${l.link ? `<div id="linkPreview_${l.id}" style="display:none">${renderLinkEmbed(l.link, l.id)}</div>` : ''}
        <textarea class="lesson-notes-area" placeholder="ملاحظات الدرس..." oninput="saveLessonNote('${subject.id}','${l.id}',this.value)">${l.notes||''}</textarea>
        <div class="lesson-detail-actions">
          <button class="btn-sm btn-glass${l.done?'-accent':'-accent'}" onclick="completeLessonToggle('${subject.id}','${l.id}')">
            ${l.done?'<i class="fa fa-undo"></i> إلغاء الإكمال':'<i class="fa fa-check"></i> إكمال الدرس'}
          </button>
          <button class="btn-sm btn-glass" onclick="openEditLessonModal('${subject.id}','${l.id}')"><i class="fa fa-edit"></i> تعديل</button>
          ${l.link?`<button class="btn-sm" style="background:rgba(34,211,238,0.1);color:var(--cyan);border:1px solid rgba(34,211,238,0.2);backdrop-filter:blur(8px)" onclick="event.stopPropagation();toggleLinkPreview('${l.id}')"><i class="fa fa-play"></i> مشاهدة</button>`:''}
          <button class="btn-sm" style="background:rgba(248,113,113,0.1);color:var(--red);border:1px solid rgba(248,113,113,0.2);backdrop-filter:blur(8px)" onclick="deleteLesson('${subject.id}','${l.id}')"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function toggleLessonExpand(lessonId) {
  const el = document.getElementById('lesson_'+lessonId);
  if (!el) return;
  el.classList.toggle('expanded');
}

function completeLessonToggle(subjectId, lessonId) {
  const subject = getSubjectById(currentUser, subjectId);
  if (!subject) return;
  const lesson = (subject.lessons||[]).find(l=>l.id===lessonId);
  if (!lesson) return;
  lesson.done = !lesson.done;
  lesson.updatedAt = new Date().toISOString();
  if (lesson.done) {
    const xpGain = lesson.difficulty==='easy'?10:lesson.difficulty==='hard'?30:20;
    subject.xp = (subject.xp||0) + xpGain;
    addXP(xpGain, `إكمال: ${lesson.name}`);
    launchConfetti();
    updateStreak(currentUser);
    addNotification('✅', `أكملت درس: ${lesson.name}`, subjectId);
  } else {
    const xpLose = lesson.difficulty==='easy'?10:lesson.difficulty==='hard'?30:20;
    subject.xp = Math.max(0,(subject.xp||0)-xpLose);
    currentUser.xp = Math.max(0,(currentUser.xp||0)-xpLose);
  }
  saveUser(currentUser);
  checkAchievements();
  renderLessons(subject);
  renderSubjectDetail(subject);
}

function completeAllLessons() {
  const subject = getSubjectById(currentUser, currentSubjectId);
  if (!subject || !subject.lessons?.length) return;
  let gained = 0;
  subject.lessons.forEach(l=>{
    if (!l.done) {
      l.done = true;
      l.updatedAt = new Date().toISOString();
      const xp = l.difficulty==='easy'?10:l.difficulty==='hard'?30:20;
      subject.xp=(subject.xp||0)+xp; gained+=xp;
    }
  });
  if (gained>0) { addXP(gained,'إكمال جميع الدروس'); launchConfetti(); launchConfetti(); }
  saveUser(currentUser);
  renderLessons(subject);
  renderSubjectDetail(subject);
  checkAchievements();
}

function togglePart(subjectId, lessonId, partIdx) {
  const subject = getSubjectById(currentUser, subjectId);
  if (!subject) return;
  const lesson = (subject.lessons||[]).find(l=>l.id===lessonId);
  if (!lesson||!lesson.parts) return;
  lesson.parts[partIdx].done = !lesson.parts[partIdx].done;
  saveUser(currentUser);
  renderLessons(subject);
}

function saveLessonNote(subjectId, lessonId, value) {
  const subject = getSubjectById(currentUser, subjectId);
  if (!subject) return;
  const lesson = (subject.lessons||[]).find(l=>l.id===lessonId);
  if (lesson) { lesson.notes=value; saveUser(currentUser); }
}

// ─── LINK / VIDEO EMBED ───────────────────────────
function getYouTubeId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

function renderLinkEmbed(url, lessonId) {
  const ytId = getYouTubeId(url);
  if (ytId) {
    return `
      <div class="video-embed-wrap">
        <iframe
          src="https://www.youtube.com/embed/${ytId}?rel=0&modestbranding=1"
          allowfullscreen
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture">
        </iframe>
      </div>`;
  }
  // Not YouTube — show styled link card
  let icon = '🔗';
  let title = 'فتح الرابط الخارجي';
  let domain = '';
  try {
    const u = new URL(url);
    domain = u.hostname.replace('www.','');
    if (domain.includes('drive.google')) { icon = '📂'; title = 'Google Drive'; }
    else if (domain.includes('docs.google')) { icon = '📄'; title = 'Google Docs'; }
    else if (domain.includes('github')) { icon = '💻'; title = 'GitHub'; }
    else if (domain.includes('notion')) { icon = '📝'; title = 'Notion'; }
    else if (domain.includes('wikipedia')) { icon = '📖'; title = 'Wikipedia'; }
    else if (domain.includes('pdf') || url.endsWith('.pdf')) { icon = '📑'; title = 'ملف PDF'; }
  } catch(e) {}
  return `
    <a href="${url}" target="_blank" class="link-preview-card" onclick="event.stopPropagation()">
      <div class="link-preview-icon">${icon}</div>
      <div class="link-preview-info">
        <div class="link-preview-title">${title}</div>
        <div class="link-preview-url">${domain || url}</div>
      </div>
      <i class="fa fa-external-link" style="color:var(--text2);font-size:12px;margin-right:auto"></i>
    </a>`;
}

function toggleLinkPreview(lessonId) {
  const el = document.getElementById('linkPreview_'+lessonId);
  if (!el) return;
  const visible = el.style.display !== 'none';
  el.style.display = visible ? 'none' : 'block';
  // Also expand the lesson if not already
  const lessonEl = document.getElementById('lesson_'+lessonId);
  if (lessonEl && !lessonEl.classList.contains('expanded')) {
    lessonEl.classList.add('expanded');
  }
}

// ─── MODALS — ADD/EDIT SUBJECT ────────────────────
function previewLinkInput(url) {
  const area = document.getElementById('lessonLinkPreviewArea');
  if (!area) return;
  if (!url.trim()) { area.innerHTML=''; return; }
  area.innerHTML = renderLinkEmbed(url, 'preview');
}

function buildEmojiGrid() {
  const grid = document.getElementById('emojiGrid');
  if (!grid) return;
  grid.innerHTML = EMOJIS.map(e=>`
    <div class="emoji-opt ${e===selectedEmoji?'selected':''}" onclick="selectEmoji('${e}')">${e}</div>
  `).join('');
}

function buildColorGrid() {
  const grid = document.getElementById('colorGrid');
  if (!grid) return;
  grid.innerHTML = COLORS.map(c=>`
    <div class="color-opt ${c===selectedColor?'selected':''}" style="background:${c}" onclick="selectColor('${c}')"></div>
  `).join('');
}

function selectEmoji(e) {
  selectedEmoji=e;
  document.querySelectorAll('.emoji-opt').forEach(el=>el.classList.toggle('selected',el.textContent===e));
}

function selectColor(c) {
  selectedColor=c;
  document.querySelectorAll('.color-opt').forEach(el=>el.classList.toggle('selected',el.style.background===c));
}

function openAddSubjectModal() {
  editingSubjectId=null;
  selectedEmoji='📚'; selectedColor='#7c5cbf'; newParts=[];
  document.getElementById('subjectModalTitle').textContent='➕ مادة جديدة';
  document.getElementById('editSubjectId').value='';
  ['subjectName','subjectDesc','subjectTotalLessons','subjectLockPw'].forEach(id=>{document.getElementById(id).value='';});
  buildEmojiGrid(); buildColorGrid();
  document.getElementById('subjectModal').classList.remove('hidden');
}

function openEditSubjectModal(id) {
  const s = getSubjectById(currentUser, id);
  if (!s) return;
  editingSubjectId=id;
  selectedEmoji=s.emoji||'📚'; selectedColor=s.color||'#7c5cbf';
  document.getElementById('subjectModalTitle').textContent='✏️ تعديل المادة';
  document.getElementById('editSubjectId').value=id;
  document.getElementById('subjectName').value=s.name;
  document.getElementById('subjectDesc').value=s.description||'';
  document.getElementById('subjectTotalLessons').value=s.totalLessons||'';
  document.getElementById('subjectLockPw').value='';
  buildEmojiGrid(); buildColorGrid();
  document.getElementById('subjectModal').classList.remove('hidden');
}

async function saveSubject() {
  const name = document.getElementById('subjectName').value.trim();
  if (!name) { showToast('❌','أدخل اسم المادة'); return; }
  const desc = document.getElementById('subjectDesc').value.trim();
  const total = parseInt(document.getElementById('subjectTotalLessons').value)||0;
  const lockPw = document.getElementById('subjectLockPw').value;
  const id = document.getElementById('editSubjectId').value;

  if (id) {
    // Edit
    const s = getSubjectById(currentUser, id);
    if (!s) return;
    s.name=name; s.description=desc; s.totalLessons=total;
    s.emoji=selectedEmoji; s.color=selectedColor;
    if (lockPw) s.lockHash = await sha256(lockPw);
    saveUser(currentUser);
    showToast('✅','تم تحديث المادة');
  } else {
    // Add
    const lockHash = lockPw ? await sha256(lockPw) : null;
    const subject = {
      id:generateId(), name, description:desc, emoji:selectedEmoji,
      color:selectedColor, totalLessons:total, xp:0, lessons:[],
      lockHash, notes:'',
      createdAt:new Date().toISOString(),
    };
    if (!currentUser.subjects) currentUser.subjects=[];
    currentUser.subjects.push(subject);
    addXP(5,'إضافة مادة جديدة');
    saveUser(currentUser);
    showToast('✅','تمت إضافة المادة');
    checkAchievements();
  }
  closeModal('subjectModal');
  renderSubjects();
  refreshTopbar();
}

async function deleteSubject(id) {
  if (!confirm('هل تريد حذف هذه المادة وكل دروسها؟')) return;
  currentUser.subjects = (currentUser.subjects||[]).filter(s=>s.id!==id);
  saveUser(currentUser);
  renderSubjects();
  refreshTopbar();
  showToast('🗑️','تم حذف المادة');
}

// ─── MODALS — ADD/EDIT LESSON ─────────────────────
function openAddLessonModal() {
  editingLessonId=null; newParts=[];
  document.getElementById('lessonModalTitle').textContent='📚 درس جديد';
  document.getElementById('editLessonId').value='';
  ['lessonName','lessonNotes','lessonLink'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('lessonDifficulty').value='easy';
  document.getElementById('partsPreview').innerHTML='';
  document.getElementById('lessonModal').classList.remove('hidden');
}

function openEditLessonModal(subjectId, lessonId) {
  const subject = getSubjectById(currentUser, subjectId);
  if (!subject) return;
  const lesson = (subject.lessons||[]).find(l=>l.id===lessonId);
  if (!lesson) return;
  editingLessonId=lessonId; newParts=[...(lesson.parts||[])];
  document.getElementById('lessonModalTitle').textContent='✏️ تعديل الدرس';
  document.getElementById('editLessonId').value=lessonId;
  document.getElementById('lessonName').value=lesson.name;
  document.getElementById('lessonDifficulty').value=lesson.difficulty||'easy';
  document.getElementById('lessonNotes').value=lesson.notes||'';
  document.getElementById('lessonLink').value=lesson.link||'';
  renderPartsPreview();
  document.getElementById('lessonModal').classList.remove('hidden');
}

function addPart(e) {
  if (e.key!=='Enter') return;
  const input = document.getElementById('partInput');
  const text = input.value.trim();
  if (!text) return;
  newParts.push({text, done:false});
  input.value='';
  renderPartsPreview();
}

function renderPartsPreview() {
  document.getElementById('partsPreview').innerHTML = newParts.map((p,i)=>`
    <div class="part-item">
      <span style="color:var(--text2);font-size:12px">${i+1}.</span>
      <span style="flex:1">${p.text}</span>
      <span onclick="removePart(${i})" style="color:var(--red);cursor:pointer;font-size:12px">✕</span>
    </div>
  `).join('');
}

function removePart(i) { newParts.splice(i,1); renderPartsPreview(); }

function saveLesson() {
  const name = document.getElementById('lessonName').value.trim();
  if (!name) { showToast('❌','أدخل اسم الدرس'); return; }
  const subject = getSubjectById(currentUser, currentSubjectId);
  if (!subject) return;

  const difficulty = document.getElementById('lessonDifficulty').value;
  const notes = document.getElementById('lessonNotes').value;
  const link = document.getElementById('lessonLink').value;
  const editId = document.getElementById('editLessonId').value;

  if (editId) {
    const lesson = (subject.lessons||[]).find(l=>l.id===editId);
    if (lesson) { lesson.name=name; lesson.difficulty=difficulty; lesson.notes=notes; lesson.link=link; lesson.parts=newParts; }
  } else {
    const lesson = { id:generateId(), name, difficulty, notes, link, parts:newParts, done:false, createdAt:new Date().toISOString() };
    if (!subject.lessons) subject.lessons=[];
    subject.lessons.push(lesson);
    addXP(2,'إضافة درس جديد');
  }
  saveUser(currentUser);
  closeModal('lessonModal');
  renderLessons(subject);
  renderSubjectDetail(subject);
  showToast('✅','تم حفظ الدرس');
}

function deleteLesson(subjectId, lessonId) {
  if (!confirm('هل تريد حذف هذا الدرس؟')) return;
  const subject = getSubjectById(currentUser, subjectId);
  if (!subject) return;
  subject.lessons = (subject.lessons||[]).filter(l=>l.id!==lessonId);
  saveUser(currentUser);
  renderLessons(subject);
  renderSubjectDetail(subject);
  showToast('🗑️','تم حذف الدرس');
}

// ─── DRAG & DROP ──────────────────────────────────
let draggedId = null;
function dragStart(e, id) { draggedId=id; e.dataTransfer.effectAllowed='move'; }
function dragOver(e) { e.preventDefault(); e.currentTarget.classList.add('drag-over'); }
function dragLeave(e) { e.currentTarget.classList.remove('drag-over'); }
function dragDrop(e, targetId) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (!draggedId || draggedId===targetId) return;
  const subs = currentUser.subjects;
  const fromIdx = subs.findIndex(s=>s.id===draggedId);
  const toIdx = subs.findIndex(s=>s.id===targetId);
  if (fromIdx<0||toIdx<0) return;
  const [moved] = subs.splice(fromIdx,1);
  subs.splice(toIdx,0,moved);
  saveUser(currentUser);
  renderSubjects();
}

// ─── MODAL HELPERS ────────────────────────────────
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// Close on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay=>{
  overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.classList.add('hidden'); });
});

// ─── POMODORO ─────────────────────────────────────
const POMO_DURATIONS = { work:25*60, short:5*60, long:15*60 };
const POMO_COLORS = { work:'url(#pomoGrad)', short:'#4ade80', long:'#60a5fa' };
const POMO_LABELS = { work:'وقت التركيز 🎯', short:'استراحة قصيرة ☕', long:'استراحة طويلة 🛋️' };

function buildPomoSessions() {
  const container = document.getElementById('pomoSessions');
  if (!container) return;
  container.innerHTML = Array.from({length:4}).map((_,i)=>`
    <div class="pomo-dot ${i<pomodoroSessionsDone?'done':''}" id="pomoDot${i}"></div>
  `).join('');
}

function setPomoMode(mode, btn) {
  pomodoroMode=mode;
  document.querySelectorAll('.pomo-mode-btn').forEach(b=>b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  resetPomodoro();
}

function updatePomoDisplay() {
  const mins = Math.floor(pomodoroSecondsLeft/60).toString().padStart(2,'0');
  const secs = (pomodoroSecondsLeft%60).toString().padStart(2,'0');
  const timeStr = `${mins}:${secs}`;

  const timeEl = document.getElementById('pomoTime');
  const focusClock = document.getElementById('focusPomoClock');
  const topDisplay = document.getElementById('pomodoroTopDisplay');
  if (timeEl) timeEl.textContent=timeStr;
  if (focusClock) focusClock.textContent=timeStr;
  if (topDisplay) topDisplay.textContent=timeStr;
  if (document.getElementById('pomoLabel')) document.getElementById('pomoLabel').textContent=POMO_LABELS[pomodoroMode];

  const total = POMO_DURATIONS[pomodoroMode];
  const progress = (pomodoroSecondsLeft/total);
  const circumference = 534.07;
  const offset = circumference*(1-progress);
  const circle = document.getElementById('pomoCircle');
  if (circle) circle.style.strokeDashoffset=offset;
}

function togglePomodoro() {
  if (pomodoroRunning) {
    stopPomodoro();
    document.getElementById('pomoPlayBtn').textContent='▶';
    if (document.getElementById('focusPlayIcon')) document.getElementById('focusPlayIcon').className='fa fa-play';
  } else {
    startPomodoro();
    document.getElementById('pomoPlayBtn').textContent='⏸';
    if (document.getElementById('focusPlayIcon')) document.getElementById('focusPlayIcon').className='fa fa-pause';
    document.getElementById('pomodoroTopDisplay').style.display='block';
  }
}

function startPomodoro() {
  pomodoroRunning=true;
  pomodoroInterval = setInterval(()=>{
    pomodoroSecondsLeft--;
    updatePomoDisplay();
    if (pomodoroSecondsLeft<=0) pomodoroComplete();
  }, 1000);
}

function stopPomodoro() {
  pomodoroRunning=false;
  clearInterval(pomodoroInterval);
}

function resetPomodoro() {
  stopPomodoro();
  pomodoroSecondsLeft = POMO_DURATIONS[pomodoroMode];
  document.getElementById('pomoPlayBtn').textContent='▶';
  document.getElementById('pomodoroTopDisplay').style.display='none';
  updatePomoDisplay();
}

function skipPomodoro() { pomodoroComplete(); }

function pomodoroComplete() {
  stopPomodoro();
  if (pomodoroMode==='work') {
    pomodoroSessionsDone = (pomodoroSessionsDone+1)%4;
    if (!currentUser.totalPomoSessions) currentUser.totalPomoSessions=0;
    currentUser.totalPomoSessions++;
    const today = getToday();
    if (!currentUser.pomodoroSessions) currentUser.pomodoroSessions={};
    currentUser.pomodoroSessions[today]=(currentUser.pomodoroSessions[today]||0)+1;
    document.getElementById('pomoTodayCount').textContent=(currentUser.pomodoroSessions[today]||0);
    addXP(15,'إكمال جلسة Pomodoro 🍅');
    updateStreak(currentUser);
    saveUser(currentUser);
    buildPomoSessions();
    showToast('🍅','انتهت جلسة التركيز! استرح قليلاً');
    launchConfetti();
    checkAchievements();
    const mode = pomodoroSessionsDone===0?'long':'short';
    setPomoMode(mode);
  } else {
    showToast('🎯','انتهت الاستراحة! حان وقت التركيز');
    setPomoMode('work');
  }
  pomodoroSecondsLeft=POMO_DURATIONS[pomodoroMode];
  updatePomoDisplay();
}

function renderPomodoro() {
  buildPomoSessions();
  updatePomoDisplay();
  const select = document.getElementById('pomoSubjectSelect');
  if (select) {
    select.innerHTML='<option value="">اختر المادة (اختياري)</option>' +
      (currentUser?.subjects||[]).map(s=>`<option value="${s.id}">${s.emoji||'📚'} ${s.name}</option>`).join('');
  }
  const today = getToday();
  const todayCount=(currentUser?.pomodoroSessions||{})[today]||0;
  const el=document.getElementById('pomoTodayCount');
  if(el) el.textContent=todayCount;
}

// Focus Mode
function enterFocusMode() {
  const select = document.getElementById('pomoSubjectSelect');
  const subjectId = select?.value;
  enterFocusModeWithSubject(subjectId);
}

function enterFocusModeWithSubject(subjectId) {
  const overlay = document.getElementById('focusOverlay');
  overlay.style.display='flex';
  const subject = subjectId ? getSubjectById(currentUser,subjectId) : null;
  const lastLesson = subject ? (subject.lessons||[]).find(l=>!l.done) : null;
  document.getElementById('focusSubjectName').textContent = subject?.name||'StudyVault Pro';
  document.getElementById('focusLessonName').textContent = lastLesson?.name||'ركّز على دراستك 🎯';
  updatePomoDisplay();
}

function exitFocusMode() { document.getElementById('focusOverlay').style.display='none'; }

// ─── ACHIEVEMENTS ─────────────────────────────────
function checkAchievements() {
  if (!currentUser) return;
  if (!currentUser.achievements) currentUser.achievements=[];
  let newlyEarned = [];
  ACHIEVEMENTS.forEach(a=>{
    if (!currentUser.achievements.includes(a.id) && a.condition(currentUser)) {
      currentUser.achievements.push(a.id);
      currentUser.xp=(currentUser.xp||0)+a.xp;
      newlyEarned.push(a);
      addNotification('🏆',`إنجاز جديد: ${a.name}!`);
    }
  });
  if (newlyEarned.length) {
    saveUser(currentUser);
    document.getElementById('newAchBadge').style.display='flex';
    newlyEarned.forEach(a=>{ setTimeout(()=>showToast(a.icon,`إنجاز: ${a.name} +${a.xp} XP`),500); });
  }
}

function renderAchievements() {
  if (!currentUser) return;
  const earned = currentUser.achievements||[];
  const grid = document.getElementById('achievementsGrid');
  const earnedCount = earned.length;
  document.getElementById('achSubtitle').textContent=`${earnedCount} من ${ACHIEVEMENTS.length} إنجاز مكتسب`;
  document.getElementById('newAchBadge').style.display='none';

  // Calculate progress for achievements
  const progMap = {
    ten_lessons: ()=>{ const v=getTotalCompletedLessons(currentUser); return {val:Math.min(v,10),max:10}; },
    fifty_lessons: ()=>{ const v=getTotalCompletedLessons(currentUser); return {val:Math.min(v,50),max:50}; },
    five_subjects: ()=>{ const v=(currentUser.subjects||[]).length; return {val:Math.min(v,5),max:5}; },
    streak_7: ()=>{ const v=currentUser.streak||0; return {val:Math.min(v,7),max:7}; },
    streak_30: ()=>{ const v=currentUser.streak||0; return {val:Math.min(v,30),max:30}; },
    pomo_5: ()=>{ const v=currentUser.totalPomoSessions||0; return {val:Math.min(v,5),max:5}; },
    pomo_50: ()=>{ const v=currentUser.totalPomoSessions||0; return {val:Math.min(v,50),max:50}; },
  };

  grid.innerHTML = ACHIEVEMENTS.map(a=>{
    const isEarned = earned.includes(a.id);
    const prog = progMap[a.id]?.();
    const progHtml = (!isEarned && prog) ? `
      <div class="ach-progress">
        <div class="ach-prog-bar"><div class="ach-prog-fill" style="width:${Math.round((prog.val/prog.max)*100)}%"></div></div>
        <div class="ach-prog-label">${prog.val} / ${prog.max}</div>
      </div>` : '';
    return `
    <div class="achievement-card ${isEarned?'earned':'locked'}">
      ${isEarned?'<div style="position:absolute;top:12px;left:12px;font-size:18px">🌟</div>':''}
      <div class="ach-icon">${a.icon}</div>
      <div class="ach-name">${a.name}</div>
      <div class="ach-desc">${a.desc}</div>
      <div class="ach-xp">+${a.xp} XP</div>
      ${progHtml}
      ${isEarned?'<div style="margin-top:8px;font-size:12px;color:var(--green)">✅ مكتسب</div>':''}
    </div>`;
  }).join('');
}

// ─── ANALYTICS ────────────────────────────────────
function renderAnalytics() {
  if (!currentUser) return;
  const container = document.getElementById('analyticsContent');
  const subjects = currentUser.subjects||[];
  const totalLessons = getTotalLessons(currentUser);
  const completedLessons = getTotalCompletedLessons(currentUser);
  const totalXP = currentUser.xp||0;
  const totalPomoMins = ((currentUser.totalPomoSessions||0)*25);
  const lv = getLevel(totalXP);

  // Completion forecast
  const remaining = totalLessons - completedLessons;
  const avgPerDay = completedLessons / Math.max(1, Object.keys(currentUser.activityLog||{}).length);
  const daysLeft = avgPerDay>0 ? Math.ceil(remaining/avgPerDay) : '∞';

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;margin-bottom:24px">
      <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px">
        <div style="font-size:15px;font-weight:700;color:var(--white);margin-bottom:16px">📊 نظرة عامة</div>
        ${[
          ['المستوى الحالي', `${lv.level} — ${lv.name}`, 'var(--accent2)'],
          ['إجمالي XP', totalXP.toLocaleString(), 'var(--gold)'],
          ['الدروس المكتملة', `${completedLessons} / ${totalLessons}`, 'var(--green)'],
          ['ساعات الدراسة', `${(totalPomoMins/60).toFixed(1)} ساعة`, 'var(--cyan)'],
          ['أيام النشاط', Object.keys(currentUser.activityLog||{}).length, 'var(--orange)'],
          ['الأيام المتتالية', `${currentUser.streak||0} 🔥`, 'var(--red)'],
        ].map(([k,v,c])=>`
          <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
            <span style="font-size:13px;color:var(--text2)">${k}</span>
            <span style="font-size:13px;font-weight:700;color:${c}">${v}</span>
          </div>
        `).join('')}
      </div>

      <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px">
        <div style="font-size:15px;font-weight:700;color:var(--white);margin-bottom:16px">📚 توزيع المواد</div>
        ${subjects.length ? subjects.map(s=>{
          const pct=getSubjectProgress(s);
          return `<div style="margin-bottom:14px">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px">
              <span style="font-size:13px;color:var(--text)">${s.emoji||'📚'} ${s.name}</span>
              <span style="font-size:12px;font-family:var(--mono);color:${s.color}">${pct}%</span>
            </div>
            <div style="height:8px;background:var(--border);border-radius:4px;overflow:hidden">
              <div style="height:100%;width:${pct}%;background:${s.color};border-radius:4px;transition:width 1.2s ease"></div>
            </div>
          </div>`;
        }).join('') : '<div style="color:var(--text2);font-size:13px">لا توجد مواد بعد</div>'}
      </div>

      <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px">
        <div style="font-size:15px;font-weight:700;color:var(--white);margin-bottom:16px">🔮 التوقعات</div>
        <div style="text-align:center;padding:20px 0">
          <div style="font-size:48px;font-weight:900;font-family:var(--mono);color:var(--cyan)">${daysLeft}</div>
          <div style="font-size:14px;color:var(--text2);margin-top:6px">يوم متبقٍ لإكمال الكل</div>
          <div style="margin-top:16px;font-size:13px;color:var(--text3)">
            بمعدل ${avgPerDay.toFixed(1)} درس/يوم
          </div>
        </div>
        <div style="margin-top:16px;padding:12px;background:rgba(34,211,238,0.08);border:1px solid rgba(34,211,238,0.2);border-radius:8px">
          <div style="font-size:13px;color:var(--cyan)">💡 اقتراح ذكي</div>
          <div style="font-size:12px;color:var(--text2);margin-top:6px">
            ${getSmartSuggestion()}
          </div>
        </div>
      </div>
    </div>

    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px">
      <div style="font-size:15px;font-weight:700;color:var(--white);margin-bottom:4px">📅 تقرير أسبوعي</div>
      <div style="font-size:13px;color:var(--text2);margin-bottom:16px">XP المكتسب خلال آخر 14 يوم</div>
      <div style="display:flex;align-items:flex-end;gap:6px;height:100px">
        ${buildAnalyticsBars()}
      </div>
    </div>
  `;
}

function buildAnalyticsBars() {
  const weekly = currentUser?.weeklyXP||{};
  const today = new Date();
  const vals = [];
  for (let i=13;i>=0;i--) {
    const d=new Date(today); d.setDate(today.getDate()-i);
    const key=d.toISOString().split('T')[0];
    vals.push({xp:weekly[key]||0, label:d.getDate()});
  }
  const max=Math.max(1,...vals.map(v=>v.xp));
  return vals.map(v=>{
    const h=Math.max(4,Math.round((v.xp/max)*100));
    return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
      <div style="width:100%;height:${h}px;background:linear-gradient(to top,var(--accent),var(--accent2));border-radius:4px 4px 0 0;position:relative" title="${v.xp} XP"></div>
      <div style="font-size:10px;color:var(--text3)">${v.label}</div>
    </div>`;
  }).join('');
}

function getSmartSuggestion() {
  if (!currentUser) return '';
  const subjects = currentUser.subjects||[];
  if (!subjects.length) return 'ابدأ بإضافة مادتك الأولى!';
  const lowest = [...subjects].sort((a,b)=>getSubjectProgress(a)-getSubjectProgress(b))[0];
  if (lowest) return `ركّز على "${lowest.name}" — تقدمها ${getSubjectProgress(lowest)}% فقط`;
  return 'أنت تسير بشكل رائع! 🚀';
}

// ─── SCHEDULE ─────────────────────────────────────
function renderSchedule() {
  const container = document.getElementById('scheduleContent');
  if (!container) return;
  generateSchedule();
}

function generateSchedule() {
  const container = document.getElementById('scheduleContent');
  if (!container || !currentUser) return;
  const subjects = currentUser.subjects||[];
  const days = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];

  // Smart scheduling: prioritize subjects with less progress
  const sorted = [...subjects].sort((a,b)=>getSubjectProgress(a)-getSubjectProgress(b));
  const schedule = days.map((day,i)=>{
    const daySubjects = [];
    sorted.forEach((s,si)=>{
      if (si%7===i%Math.max(1,sorted.length)) daySubjects.push(s);
    });
    // Ensure at least 1 subject per day
    if (!daySubjects.length && sorted.length) daySubjects.push(sorted[i%sorted.length]);
    return {day, subjects:daySubjects};
  });

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px">
      ${schedule.map(({day,subjects:ds})=>`
        <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:16px">
          <div style="font-weight:700;color:var(--white);margin-bottom:12px;font-size:15px">${day}</div>
          ${ds.length ? ds.map(s=>`
            <div style="display:flex;align-items:center;gap:8px;padding:8px;background:${s.color}18;border:1px solid ${s.color}44;border-radius:8px;margin-bottom:8px;cursor:pointer" onclick="openSubjectDetail('${s.id}')">
              <span style="font-size:16px">${s.emoji||'📚'}</span>
              <div>
                <div style="font-size:13px;font-weight:600;color:var(--white)">${s.name}</div>
                <div style="font-size:11px;color:var(--text2)">${getSubjectProgress(s)}% مكتمل</div>
              </div>
            </div>
          `).join('') : `<div style="font-size:13px;color:var(--text3)">يوم راحة 😴</div>`}
        </div>
      `).join('')}
    </div>
    <div style="margin-top:16px;background:rgba(124,92,191,0.1);border:1px solid rgba(124,92,191,0.3);border-radius:var(--radius-sm);padding:14px;font-size:13px;color:var(--text2)">
      💡 الجدول مبني تلقائياً بناءً على تقدمك — المواد الأقل تقدماً لها أولوية أعلى
    </div>
  `;
}

// ─── PROFILE ──────────────────────────────────────
function renderProfile() {
  if (!currentUser) return;
  const u = currentUser;
  const container = document.getElementById('profileContent');
  const lv = getLevel(u.xp||0);
  const age = u.birthday ? Math.floor((Date.now()-new Date(u.birthday))/(365.25*86400000)) : '—';
  const genderMap = {male:'ذكر 👨', female:'أنثى 👩'};
  const natMap = {sa:'🇸🇦 سعودي',ae:'🇦🇪 إماراتي',kw:'🇰🇼 كويتي',qa:'🇶🇦 قطري',bh:'🇧🇭 بحريني',om:'🇴🇲 عُماني',eg:'🇪🇬 مصري',jo:'🇯🇴 أردني',iq:'🇮🇶 عراقي',other:'🌍 أخرى'};
  // avatarData = base64 image string, avatar = emoji (legacy), fallback = initials

  container.innerHTML = `
    <div class="profile-card">
      <div class="profile-header">
        <div style="text-align:center">
          <div class="profile-avatar-large" onclick="toggleProfileAvatarPicker()" id="profileAvatar">
            ${u.avatarData
              ? `<img src="${u.avatarData}" alt="صورة" style="width:100%;height:100%;object-fit:cover;border-radius:24px">`
              : `<span style="font-size:48px;line-height:1">${u.avatar||'👤'}</span>`
            }
            <div class="avatar-edit-overlay"><i class="fa fa-camera" style="font-size:22px"></i></div>
          </div>
          <div style="font-size:11px;color:var(--text2);margin-top:8px">📷 اضغط لتغيير الصورة</div>
        </div>
        <div style="flex:1">
          <div class="profile-name">${u.fullname||u.username}</div>
          <div class="profile-role" style="margin-top:4px">
            <span style="background:rgba(124,92,191,0.15);border:1px solid rgba(124,92,191,0.3);padding:3px 10px;border-radius:20px;font-size:13px">${lv.name} — المستوى ${lv.level}</span>
          </div>
          <div class="profile-joined" style="margin-top:10px">عضو منذ: ${formatDate(u.createdAt)}</div>
          <div style="margin-top:4px;font-size:12px;color:var(--text2)">آخر دخول: ${formatDate(u.lastLogin)}</div>
          <div style="margin-top:12px;display:flex;gap:16px">
            <div style="text-align:center">
              <div style="font-size:20px;font-weight:800;color:var(--accent2);font-family:var(--mono)">${u.xp||0}</div>
              <div style="font-size:11px;color:var(--text2)">XP الكلي</div>
            </div>
            <div style="text-align:center">
              <div style="font-size:20px;font-weight:800;color:var(--orange);font-family:var(--mono)">${u.streak||0}</div>
              <div style="font-size:11px;color:var(--text2)">يوم متتالي</div>
            </div>
            <div style="text-align:center">
              <div style="font-size:20px;font-weight:800;color:var(--gold);font-family:var(--mono)">${(u.achievements||[]).length}</div>
              <div style="font-size:11px;color:var(--text2)">إنجاز</div>
            </div>
          </div>
        </div>
      </div>
      <!-- Avatar Upload Panel -->
      <div id="profileAvatarPickerWrap" style="display:none;margin-top:16px;padding:20px;background:rgba(255,255,255,0.03);border-radius:14px;border:1px solid rgba(255,255,255,0.08);backdrop-filter:blur(12px)">
        <div style="font-size:14px;font-weight:700;color:var(--white);margin-bottom:14px">📷 تغيير الصورة الشخصية</div>
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div style="position:relative;flex-shrink:0">
            <div id="profileUploadPreview" style="width:80px;height:80px;border-radius:20px;background:linear-gradient(135deg,var(--accent),var(--pink));display:flex;align-items:center;justify-content:center;font-size:36px;overflow:hidden;border:2px solid rgba(255,255,255,0.1)">
              <span id="profileUploadEmoji">👤</span>
              <img id="profileUploadImg" src="" style="display:none;width:100%;height:100%;object-fit:cover" alt="">
            </div>
          </div>
          <div style="flex:1;min-width:160px">
            <div style="font-size:13px;color:var(--text2);margin-bottom:12px;line-height:1.6">
              اختر صورة من معرض صورك<br>
              <span style="font-size:11px;color:var(--text3)">PNG أو JPG — تُحفظ محلياً في المتصفح</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <label for="profileImageInput" style="display:inline-flex;align-items:center;gap:6px;padding:9px 16px;background:rgba(124,92,191,0.2);border:1px solid rgba(124,92,191,0.4);border-radius:10px;color:var(--accent2);font-size:13px;font-weight:600;cursor:pointer;transition:all 0.2s;backdrop-filter:blur(8px)">
                <i class="fa fa-image"></i> اختر صورة
              </label>
              <button class="btn-sm btn-glass" onclick="profileRemoveImage()" style="font-size:12px">
                <i class="fa fa-times"></i> إزالة
              </button>
            </div>
            <input type="file" id="profileImageInput" accept="image/*" style="display:none" onchange="handleProfileImageUpload(event)">
          </div>
        </div>
        <button class="btn-sm btn-glass-accent" style="margin-top:14px;width:100%;justify-content:center" onclick="saveProfileAvatar()">
          💾 حفظ الصورة
        </button>
      </div>
      <div class="profile-info-grid" style="margin-top:20px">
        <div class="profile-info-item"><div class="profile-info-label">اسم المستخدم</div><div class="profile-info-value">@${u.username}</div></div>
        <div class="profile-info-item"><div class="profile-info-label">الجنس</div><div class="profile-info-value">${genderMap[u.gender]||'—'}</div></div>
        <div class="profile-info-item"><div class="profile-info-label">العمر</div><div class="profile-info-value">${age} سنة</div></div>
        <div class="profile-info-item"><div class="profile-info-label">تاريخ الميلاد</div><div class="profile-info-value">${u.birthday?formatDate(u.birthday):'—'}</div></div>
        <div class="profile-info-item"><div class="profile-info-label">الجنسية</div><div class="profile-info-value">${natMap[u.nationality]||u.nationality||'—'}</div></div>
        <div class="profile-info-item"><div class="profile-info-label">الإنجازات</div><div class="profile-info-value" style="color:var(--gold)">🏆 ${(u.achievements||[]).length}</div></div>
      </div>
    </div>
    <div class="profile-card">
      <div style="font-size:16px;font-weight:700;color:var(--white);margin-bottom:16px">🔐 إعدادات الأمان</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn-sm btn-glass-accent" onclick="changePasswordPrompt()">
          <i class="fa fa-key"></i> تغيير كلمة المرور
        </button>
        <button class="btn-sm btn-glass" onclick="exportData()">
          <i class="fa fa-download"></i> تصدير بياناتي
        </button>
        <button class="btn-sm" style="background:rgba(248,113,113,0.1);color:var(--red);border:1px solid rgba(248,113,113,0.25);backdrop-filter:blur(8px)" onclick="deleteAccount()">
          <i class="fa fa-trash"></i> حذف الحساب
        </button>
      </div>
    </div>
  `;
}

// ─── PROFILE IMAGE UPLOAD ─────────────────────────
let profileAvatarTempData = null; // base64 new image

function toggleProfileAvatarPicker() {
  const wrap = document.getElementById('profileAvatarPickerWrap');
  const visible = wrap.style.display !== 'none';
  wrap.style.display = visible ? 'none' : 'block';
  if (!visible) {
    profileAvatarTempData = null;
    // Show current avatar in upload preview
    const previewImg = document.getElementById('profileUploadImg');
    const previewEmoji = document.getElementById('profileUploadEmoji');
    if (currentUser.avatarData) {
      if (previewImg) { previewImg.src = currentUser.avatarData; previewImg.style.display = 'block'; }
      if (previewEmoji) previewEmoji.style.display = 'none';
    } else {
      if (previewImg) previewImg.style.display = 'none';
      if (previewEmoji) { previewEmoji.style.display = 'block'; previewEmoji.textContent = currentUser.avatar || '👤'; }
    }
  }
}

function handleProfileImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 3 * 1024 * 1024) { showToast('❌', 'الصورة يجب أن تكون أقل من 3MB'); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    profileAvatarTempData = e.target.result;
    const previewImg = document.getElementById('profileUploadImg');
    const previewEmoji = document.getElementById('profileUploadEmoji');
    if (previewImg) { previewImg.src = profileAvatarTempData; previewImg.style.display = 'block'; }
    if (previewEmoji) previewEmoji.style.display = 'none';
    showToast('📷', 'تم تحميل الصورة — اضغط "حفظ" لتطبيقها');
  };
  reader.readAsDataURL(file);
}

function profileRemoveImage() {
  profileAvatarTempData = '__remove__';
  const previewImg = document.getElementById('profileUploadImg');
  const previewEmoji = document.getElementById('profileUploadEmoji');
  if (previewImg) previewImg.style.display = 'none';
  if (previewEmoji) { previewEmoji.style.display = 'block'; previewEmoji.textContent = '👤'; }
}

function saveProfileAvatar() {
  if (profileAvatarTempData === '__remove__') {
    currentUser.avatarData = null;
    currentUser.avatar = null;
  } else if (profileAvatarTempData) {
    currentUser.avatarData = profileAvatarTempData;
  } else {
    // Nothing selected
    document.getElementById('profileAvatarPickerWrap').style.display = 'none';
    return;
  }
  saveUser(currentUser);
  refreshTopbar();
  renderProfile(); // re-render to show new image
  showToast('✅', 'تم حفظ الصورة الشخصية');
}

async function changePasswordPrompt() {
  const oldPw = prompt('كلمة المرور الحالية:');
  if (!oldPw) return;
  const oldHash = await sha256(oldPw);
  if (oldHash !== currentUser.passwordHash) { showToast('❌','كلمة المرور الحالية خاطئة'); return; }
  const newPw = prompt('كلمة المرور الجديدة (6 أحرف على الأقل):');
  if (!newPw||newPw.length<6) { showToast('❌','كلمة المرور قصيرة جداً'); return; }
  currentUser.passwordHash = await sha256(newPw);
  saveUser(currentUser);
  showToast('✅','تم تغيير كلمة المرور');
}

function exportData() {
  const data = JSON.stringify(currentUser, null, 2);
  const blob = new Blob([data], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `studyvault_${currentUser.username}_backup.json`;
  a.click();
  showToast('💾','تم تصدير البيانات');
}

function deleteAccount() {
  if (!confirm('⚠️ هل أنت متأكد؟ سيتم حذف جميع بياناتك نهائياً!')) return;
  if (!confirm('آخر تأكيد — سيتم حذف الحساب بشكل كامل ولا يمكن التراجع!')) return;
  DB.del(getUserKey(currentUser.username));
  logout();
}

// ─── SETTINGS ─────────────────────────────────────
function renderSettings() {
  if (!currentUser) return;
  const s = currentUser.settings||{};
  const container = document.getElementById('settingsContent');
  container.innerHTML = `
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px;margin-bottom:16px">
      <div class="settings-section">
        <div class="settings-title">🎨 ثيمات المظهر</div>
        <p style="font-size:13px;color:var(--text2);margin-bottom:12px">اختر ثيماً يناسب ذوقك — يمكنك أيضاً الضغط على زر 🌙 في الأعلى للتبديل السريع</p>
        <div class="theme-picker">
          ${THEME_DEFS.map(t=>`
            <div class="theme-card ${currentTheme===t.id?'active':''}" style="background:${t.colors[0]};border-color:${currentTheme===t.id?t.colors[1]:'rgba(255,255,255,0.06)'}" onclick="applyThemeFromSettings('${t.id}',this)">
              <div style="font-size:24px;margin-bottom:8px">${t.icon||'🎨'}</div>
              <div class="theme-card-preview">
                <div style="background:${t.colors[0]}"></div>
                <div style="background:${t.colors[1]}"></div>
                <div style="background:${t.colors[2]}"></div>
              </div>
              <div class="theme-card-name" style="color:${t.colors[2]};margin-top:6px">${t.name}</div>
              ${currentTheme===t.id?`<div style="font-size:10px;margin-top:4px;background:${t.colors[1]};color:#000;border-radius:4px;padding:1px 6px;display:inline-block">✓ مفعّل</div>`:''}
            </div>
          `).join('')}
        </div>
      </div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px;margin-bottom:16px">
      <div class="settings-section">
        <div class="settings-title">🔔 الإشعارات</div>
        <div class="settings-item">
          <div class="settings-item-info"><h4>تنبيهات الإنجازات</h4><p>إشعار عند كسب إنجاز جديد</p></div>
          <div class="toggle on"></div>
        </div>
        <div class="settings-item">
          <div class="settings-item-info"><h4>تذكير يومي</h4><p>تذكير بالمذاكرة</p></div>
          <div class="toggle ${s.dailyReminder?'on':''}" onclick="toggleSetting('dailyReminder',this)"></div>
        </div>
      </div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px;margin-bottom:16px">
      <div class="settings-section">
        <div class="settings-title">⏱️ Pomodoro</div>
        <div class="settings-item">
          <div class="settings-item-info"><h4>مدة التركيز</h4><p>دقيقة</p></div>
          <input type="number" value="25" min="5" max="90" class="form-input" style="width:80px;text-align:center" onchange="POMO_DURATIONS.work=this.value*60">
        </div>
      </div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px">
      <div class="settings-section">
        <div class="settings-title">💾 البيانات</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn-sm btn-glass-accent" onclick="exportData()"><i class="fa fa-download"></i> تصدير</button>
          <button class="btn-sm btn-glass" onclick="importData()"><i class="fa fa-upload"></i> استيراد</button>
        </div>
      </div>
    </div>
  `;
}

function applyThemeFromSettings(themeId, card) {
  applyTheme(themeId);
  if (currentUser) {
    if (!currentUser.settings) currentUser.settings={};
    currentUser.settings.theme = themeId;
    saveUser(currentUser);
  }
  renderSettings(); // re-render to show active state
}

function toggleSetting(key, el) {
  el.classList.toggle('on');
  if (!currentUser.settings) currentUser.settings={};
  currentUser.settings[key] = el.classList.contains('on');
  saveUser(currentUser);
}

function importData() {
  const input = document.createElement('input');
  input.type='file'; input.accept='.json';
  input.onchange = e=>{
    const file=e.target.files[0];
    const reader=new FileReader();
    reader.onload=ev=>{
      try {
        const data=JSON.parse(ev.target.result);
        if (data.username) {
          saveUser(data);
          showToast('✅','تم استيراد البيانات بنجاح');
        }
      } catch(e) { showToast('❌','ملف غير صحيح'); }
    };
    reader.readAsText(file);
  };
  input.click();
}

// ─── QUIZ ─────────────────────────────────────────
const QUIZ_QUESTIONS = {
  default:[
    {q:'ما هو الغرض الرئيسي من الدراسة المنتظمة؟', opts:['الترفيه','تعزيز الفهم والاحتفاظ بالمعلومات','تضييع الوقت','إرضاء الآخرين'], ans:1},
    {q:'ما هي تقنية Pomodoro؟', opts:['نوع من الطعام','أسلوب مذاكرة مع فترات راحة','تطبيق جوال','نظام ألوان'], ans:1},
    {q:'كم يستغرق تكوين عادة جديدة تقريباً؟', opts:['3 أيام','66 يوماً','أسبوع','شهر'], ans:1},
  ]
};

function renderSubjectQuiz(subject) {
  const area = document.getElementById('quizArea');
  if (!area) return;
  const questions = QUIZ_QUESTIONS.default;
  let current=0, score=0, answered=false;

  function showQ() {
    const q=questions[current];
    area.innerHTML=`
      <div style="font-size:12px;color:var(--text2);margin-bottom:8px">السؤال ${current+1} من ${questions.length}</div>
      <div class="quiz-question">${q.q}</div>
      <div class="quiz-options">
        ${q.opts.map((o,i)=>`<div class="quiz-opt" onclick="selectOpt(this,${i},${q.ans})">${o}</div>`).join('')}
      </div>
      <button id="nextBtn" class="btn-sm btn-accent" style="margin-top:16px;display:none" onclick="nextQ()">
        ${current<questions.length-1?'التالي ←':'عرض النتيجة 🏆'}
      </button>
    `;
    window.selectOpt=(el,chosen,correct)=>{
      if (answered) return; answered=true;
      document.querySelectorAll('.quiz-opt').forEach((o,i)=>{
        if(i===correct) o.classList.add('correct');
        else if(i===chosen&&chosen!==correct) o.classList.add('wrong');
      });
      if(chosen===correct){score++;addXP(5,'إجابة صحيحة في الاختبار!');}
      document.getElementById('nextBtn').style.display='block';
    };
    window.nextQ=()=>{
      current++; answered=false;
      if(current<questions.length) showQ();
      else area.innerHTML=`
        <div style="text-align:center;padding:30px">
          <div style="font-size:60px">${score===questions.length?'🏆':score>0?'👍':'📚'}</div>
          <div style="font-size:28px;font-weight:800;color:var(--white);margin:12px 0">${score}/${questions.length}</div>
          <div style="font-size:14px;color:var(--text2)">أجبت ${score} إجابة صحيحة</div>
          <button class="btn-sm btn-accent" style="margin-top:16px" onclick="renderSubjectQuiz(currentUser.subjects.find(s=>s.id==='${subject.id}'))">إعادة الاختبار</button>
        </div>`;
    };
  }
  showQ();
}

function renderSubjectStats(subject) {
  const area = document.getElementById('subjectStatsArea');
  if (!area) return;
  const lessons = subject.lessons||[];
  const done = lessons.filter(l=>l.done).length;
  const easy = lessons.filter(l=>l.difficulty==='easy').length;
  const medium = lessons.filter(l=>l.difficulty==='medium').length;
  const hard = lessons.filter(l=>l.difficulty==='hard').length;

  area.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px">
      ${[
        ['📚 الدروس',''+lessons.length,'var(--text)'],
        ['✅ مكتمل',''+done,'var(--green)'],
        ['🟢 سهل',''+easy,'var(--green)'],
        ['🟡 متوسط',''+medium,'var(--orange)'],
        ['🔴 صعب',''+hard,'var(--red)'],
        ['⚡ XP المكتسب',''+(subject.xp||0),'var(--gold)'],
      ].map(([l,v,c])=>`
        <div style="background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:14px;text-align:center">
          <div style="font-size:20px;margin-bottom:4px">${l}</div>
          <div style="font-size:22px;font-weight:800;color:${c};font-family:var(--mono)">${v}</div>
        </div>
      `).join('')}
    </div>
  `;
}

// ─── NOTIFICATIONS ────────────────────────────────
function addNotification(icon, text, subjectId) {
  if (!currentUser) return;
  if (!currentUser.notifications) currentUser.notifications=[];
  currentUser.notifications.unshift({icon, text, time:new Date().toISOString(), read:false, subjectId});
  if (currentUser.notifications.length>20) currentUser.notifications.pop();
  saveUser(currentUser);
  refreshTopbar();
}

function toggleNotifPanel() {
  const panel = document.getElementById('notifPanel');
  panel.classList.toggle('hidden');
  if (!panel.classList.contains('hidden')) {
    const notifs = currentUser?.notifications||[];
    document.getElementById('notifList').innerHTML = notifs.length ?
      notifs.map(n=>`
        <div class="notif-item">
          <div class="notif-icon">${n.icon}</div>
          <div>
            <div class="notif-text">${n.text}</div>
            <div class="notif-time">${formatDate(n.time)}</div>
          </div>
        </div>
      `).join('') : '<div style="padding:20px;text-align:center;color:var(--text2)">لا توجد إشعارات</div>';
    // Mark as read
    if (currentUser) {
      (currentUser.notifications||[]).forEach(n=>n.read=true);
      saveUser(currentUser);
      refreshTopbar();
    }
  }
}

function hideNotifPanel() { document.getElementById('notifPanel').classList.add('hidden'); }

function checkDailyNotifications() {
  if (!currentUser) return;
  const streak = currentUser.streak||0;
  if (streak===0) addNotification('🚀','ابدأ رحلتك اليوم!');
  else if (streak>=7) addNotification('🔥',`سلسلة ${streak} يوم! لا تكسرها!`);
  const subjects = currentUser.subjects||[];
  const neglected = subjects.filter(s=>{
    const lessons=s.lessons||[];
    return lessons.length>0 && getSubjectProgress(s)<20;
  });
  if (neglected.length) addNotification('⚠️',`"${neglected[0].name}" تحتاج اهتماماً!`);
}

// ─── SEARCH ───────────────────────────────────────
function toggleSearch() {
  const bar = document.getElementById('searchBar');
  const visible = bar.style.display!=='none';
  bar.style.display=visible?'none':'block';
  if (!visible) document.getElementById('globalSearchInput').focus();
}

function globalSearch(q) {
  const container = document.getElementById('searchResults');
  if (!q.trim()) { container.innerHTML=''; return; }
  const results = [];
  (currentUser?.subjects||[]).forEach(s=>{
    if (s.name.toLowerCase().includes(q.toLowerCase())) results.push({type:'subject', item:s});
    (s.lessons||[]).forEach(l=>{
      if (l.name.toLowerCase().includes(q.toLowerCase())) results.push({type:'lesson', item:l, subject:s});
    });
  });
  if (!results.length) { container.innerHTML='<div style="color:var(--text2);font-size:14px;padding:10px">لا توجد نتائج</div>'; return; }
  container.innerHTML = results.slice(0,8).map(r=>`
    <div style="background:var(--card);border:1px solid var(--border);border-radius:8px;padding:12px;cursor:pointer;display:flex;align-items:center;gap:10px"
      onclick="${r.type==='subject'?`navigateTo('subjects');closeSearch()`:`openSubjectDetail('${r.subject.id}');closeSearch()`}">
      <span style="font-size:20px">${r.type==='subject'?r.item.emoji||'📚':'📖'}</span>
      <div>
        <div style="font-size:14px;font-weight:600;color:var(--white)">${r.item.name}</div>
        <div style="font-size:12px;color:var(--text2)">${r.type==='subject'?'مادة':`درس في ${r.subject.name}`}</div>
      </div>
    </div>
  `).join('');
}

function closeSearch() {
  document.getElementById('searchBar').style.display='none';
  document.getElementById('searchResults').innerHTML='';
}

// ─── TOAST ────────────────────────────────────────
let toastTimeout;
function showToast(icon, text) {
  const toast = document.getElementById('toast');
  document.getElementById('toastIcon').textContent=icon;
  document.getElementById('toastText').textContent=text;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout=setTimeout(()=>toast.classList.remove('show'),3000);
}

// ─── LEVEL UP ─────────────────────────────────────
function showLevelUp(level, name) {
  const overlay = document.createElement('div');
  overlay.className='level-up-toast';
  overlay.innerHTML=`
    <div class="level-up-card">
      <div class="level-up-emoji">🎉</div>
      <div class="level-up-title">ارتقيت مستوى!</div>
      <div class="level-up-num">${level}</div>
      <div class="level-up-name">${name}</div>
    </div>`;
  document.body.appendChild(overlay);
  launchConfetti(); launchConfetti();
  setTimeout(()=>overlay.remove(),3500);
}

// ─── CONFETTI ─────────────────────────────────────
function launchConfetti() {
  const colors=['#7c5cbf','#22d3ee','#4ade80','#f5c842','#f472b6','#fb923c','#f87171'];
  const container=document.getElementById('confettiContainer');
  for (let i=0;i<30;i++) {
    const piece=document.createElement('div');
    piece.className='confetti-piece';
    piece.style.cssText=`
      left:${Math.random()*100}vw;
      background:${colors[Math.floor(Math.random()*colors.length)]};
      width:${6+Math.random()*8}px;height:${6+Math.random()*8}px;
      border-radius:${Math.random()>0.5?'50%':'2px'};
      animation-duration:${2+Math.random()*2}s;
      animation-delay:${Math.random()*0.5}s;
    `;
    container.appendChild(piece);
    setTimeout(()=>piece.remove(),4000);
  }
}

// ─── KEYBOARD SHORTCUTS ───────────────────────────
document.addEventListener('keydown',e=>{
  if (e.ctrlKey||e.metaKey) {
    if (e.key==='k') { e.preventDefault(); toggleSearch(); }
    if (e.key==='1') { e.preventDefault(); navigateTo('dashboard'); }
    if (e.key==='2') { e.preventDefault(); navigateTo('subjects'); }
    if (e.key==='3') { e.preventDefault(); navigateTo('pomodoro'); }
  }
  if (e.key==='Escape') { closeSearch(); hideNotifPanel(); }
});

// ─── DATE DISPLAY ─────────────────────────────────
function updateClock() {
  const el=document.getElementById('dashDate');
  if (el) el.textContent=`${getDayOfWeek()} — ${new Date().toLocaleDateString('ar-SA',{year:'numeric',month:'long',day:'numeric'})}`;
}
setInterval(updateClock,60000);

// ─── AUTO THEME BASED ON TIME ─────────────────────
function autoThemeCheck() {
  const h=getHour();
  const prefersDark = h<7||h>19;
  if (!currentUser?.settings?.themeOverride) {
    // Don't auto-change if user manually set it
  }
}

// ─── INIT ─────────────────────────────────────────
window.addEventListener('load',()=>{
  // Check if already have session
  const lastUser=DB.get('lastSession');
  if (lastUser) {
    const userData=loadUser(lastUser);
    if (userData) {
      startApp(userData);
    }
  }
  // Set today's date
  if (document.getElementById('regBirthday')) {
    document.getElementById('regBirthday').max=new Date().toISOString().split('T')[0];
  }
});

// Prevent closing modal on ESC in pomodoro
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') {
    ['subjectModal','lessonModal','unlockModal','quizModal'].forEach(id=>{
      const el=document.getElementById(id);
      if(el&&!el.classList.contains('hidden')) el.classList.add('hidden');
    });
  }
});

// ─── DEMO AUTO-LOGIN (REMOVE IN PRODUCTION) ───────
// Uncomment to skip login during development:
// window.addEventListener('load',()=>startApp({username:'demo',fullname:'مستخدم تجريبي',xp:150,streak:3,subjects:[],achievements:[],settings:{theme:'dark'}}));

// ─── PARTICLES BACKGROUND ─────────────────────────
function initParticles() {
  const container = document.getElementById('bgParticles');
  if (!container) return;
  container.innerHTML = '';
  const colors = ['rgba(124,92,191,0.4)','rgba(34,211,238,0.3)','rgba(244,114,182,0.3)','rgba(250,204,21,0.2)'];
  const count = window.innerWidth < 768 ? 12 : 22;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 6 + 2;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const left = Math.random() * 100;
    const duration = Math.random() * 20 + 15;
    const delay = Math.random() * 20;
    p.style.cssText = `
      width:${size}px;height:${size}px;
      background:${color};
      left:${left}%;
      animation-duration:${duration}s;
      animation-delay:-${delay}s;
      box-shadow: 0 0 ${size*3}px ${color};
    `;
    container.appendChild(p);
  }
}

// ─── MOBILE NAV ───────────────────────────────────
function updateMobileNav(page) {
  document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('active'));
  const el = document.getElementById('mnav' + page.charAt(0).toUpperCase() + page.slice(1));
  if (el) el.classList.add('active');
}

// Patch navigateTo to also update mobile nav
const _originalNavigateTo = navigateTo;
navigateTo = function(page) {
  _originalNavigateTo(page);
  updateMobileNav(page);
  scrollMainToTop();
};

// ─── STREAK FIRE ANIMATION ────────────────────────
function animateStreakIfHigh() {
  const el = document.getElementById('dashStreak');
  if (!el || !currentUser) return;
  if ((currentUser.streak||0) >= 3) {
    el.classList.add('streak-fire-anim');
  }
}

// ─── WELCOME BANNER ENTRANCE ──────────────────────
function animateWelcomeBanner() {
  const banner = document.getElementById('welcomeBanner');
  if (!banner) return;
  banner.style.opacity = '0';
  banner.style.transform = 'translateY(24px)';
  setTimeout(() => {
    banner.style.transition = 'opacity 0.8s cubic-bezier(0.4,0,0.2,1), transform 0.8s cubic-bezier(0.4,0,0.2,1)';
    banner.style.opacity = '1';
    banner.style.transform = 'translateY(0)';
  }, 100);
}

// ─── FOCUS MODE (new feature) ─────────────────────
let focusMode = false;
function toggleFocusMode() {
  focusMode = !focusMode;
  const sidebar = document.querySelector('.sidebar');
  const topbar = document.querySelector('.topbar');
  const mobileNav = document.getElementById('mobileNav');
  if (focusMode) {
    document.body.classList.add('focus-mode');
    if (sidebar) sidebar.style.display = 'none';
    showToast('🎯', 'وضع التركيز مفعّل — اضغط F لإيقافه');
  } else {
    document.body.classList.remove('focus-mode');
    if (sidebar) sidebar.style.display = '';
    showToast('💡', 'عدنا للوضع العادي');
  }
}
document.addEventListener('keydown', e => {
  if (e.key === 'f' || e.key === 'F') {
    if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      toggleFocusMode();
    }
  }
});

// ─── KEYBOARD SHORTCUTS ───────────────────────────
document.addEventListener('keydown', e => {
  if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;
  if (e.key === 'd') navigateTo('dashboard');
  if (e.key === 'm') navigateTo('subjects');
  if (e.key === 'p') navigateTo('pomodoro');
  if (e.key === 's') navigateTo('stats');
  if (e.key === 'Escape') closeAllModals();
});

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
}

// ─── CLOCK IN TOPBAR ──────────────────────────────
function startLiveClock() {
  const el = document.getElementById('liveClock');
  if (!el) return;
  const update = () => {
    const now = new Date();
    el.textContent = now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  };
  update();
  setInterval(update, 1000);
}

// ─── PATCH startApp to init new features ─────────
const _origStartApp = startApp;
startApp = function(user) {
  _origStartApp(user);
  setTimeout(() => {
    initParticles();
    animateWelcomeBanner();
    animateStreakIfHigh();
    startLiveClock();
    const clock = document.getElementById('liveClock');
    if (clock) clock.style.display = 'block';
    // Show mobile nav only when logged in
    const mn = document.getElementById('mobileNav');
    if (mn) mn.style.display = '';
  }, 300);
};

// ─── PATCH renderDashboard for new animations ─────
const _origRenderDash = renderDashboard;
renderDashboard = function() {
  _origRenderDash();
  setTimeout(() => {
    animateWelcomeBanner();
    animateStreakIfHigh();
  }, 50);
};

// ─── SMOOTH PAGE TRANSITIONS ──────────────────────
const _origShowPage = window.showPage;
if (typeof showPage !== 'undefined') {
  const __origShowPage = showPage;
  showPage = function(id) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(p => { p.style.opacity = '0'; p.style.transform = 'translateY(10px)'; });
    setTimeout(() => {
      __origShowPage(id);
      const active = document.getElementById('page' + id.charAt(0).toUpperCase() + id.slice(1));
      if (active) {
        active.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        active.style.opacity = '1';
        active.style.transform = 'translateY(0)';
      }
    }, 120);
  };
}

// ─── HIDE MOBILE NAV ON AUTH SCREEN ──────────────
const mn = document.getElementById('mobileNav');
if (mn) mn.style.display = 'none';

// ─── WATER REMINDER ───────────────────────────────
let waterReminderInterval = null;
function startWaterReminder() {
  if (waterReminderInterval) {
    clearInterval(waterReminderInterval);
    waterReminderInterval = null;
    showToast('❌', 'تم إيقاف تذكير الماء');
    return;
  }
  showToast('💧', 'تذكير الماء مفعّل — كل ٣٠ دقيقة');
  waterReminderInterval = setInterval(() => {
    showToast('💧', 'اشرب ماءً! صحتك أولاً 💙');
    // Try browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('💧 تذكير الماء', { body: 'حان وقت شرب الماء! صحتك أولاً', icon: '💧' });
    }
  }, 30 * 60 * 1000); // 30 min
}

// ─── REQUEST NOTIF PERMISSION ─────────────────────
function requestNotifPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

// ─── SCROLL TO TOP ON PAGE CHANGE ─────────────────
function scrollMainToTop() {
  const main = document.querySelector('.main');
  if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
}



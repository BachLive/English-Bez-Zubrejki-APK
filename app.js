let learnedWords = new Set(JSON.parse(localStorage.getItem("en_learned") || "[]"));
let mistakeWords = JSON.parse(localStorage.getItem("en_mistakes") || "[]");
let doneLessons = new Set(JSON.parse(localStorage.getItem("en_done_lessons") || "[]"));
let isLightTheme = localStorage.getItem("en_light_theme") === "1";

let activeCourse = null;
let activeLesson = null;
let steps = [];
let stepIdx = 0;
let isReviewMode = false;

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, dur = 0.08) {
  if (navigator.vibrate) navigator.vibrate(15);
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.07, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.remove("show"), 2300);
}

function saveProgress() {
  localStorage.setItem("en_learned", JSON.stringify([...learnedWords]));
  localStorage.setItem("en_mistakes", JSON.stringify(mistakeWords));
  localStorage.setItem("en_done_lessons", JSON.stringify([...doneLessons]));
}

function addMistake(wordObj) {
  if (!mistakeWords.some(w => w.en === wordObj.en)) {
    mistakeWords.push(wordObj);
    saveProgress();
  }
}

function removeMistake(enWord) {
  mistakeWords = mistakeWords.filter(w => w.en !== enWord);
  saveProgress();
}

function switchScreen(id, pushHist = true) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  if (pushHist && id !== "homeScreen") {
    history.pushState({ screen: id }, "");
  }
  if (id === "homeScreen") updateHomeUI();
}

window.addEventListener("popstate", () => {
  if (!document.getElementById("homeScreen").classList.contains("active")) {
    switchScreen("homeScreen", false);
  }
});

function updateHomeUI() {
  const custom = JSON.parse(localStorage.getItem("en_custom_dict") || "[]");
  const count = learnedWords.size + custom.length;
  document.getElementById("wordsLearned").textContent = count;

  let lvlTitle = "Ступень A0 • Старт с нуля";
  if (count >= 40) lvlTitle = "Ступень A1 • Базовый уровень";
  if (count >= 80) lvlTitle = "Ступень A2 • Уверенный разговор";
  if (count >= 130) lvlTitle = "Ступень B1 • Свободная речь";
  if (count >= 180) lvlTitle = "Ступень B2 • Продвинутый уровень";
  document.getElementById("levelBadge").textContent = lvlTitle;

  const list = document.getElementById("courseList");
  list.innerHTML = "";
  COURSES.forEach(c => {
    const doneCnt = c.lessons.filter(l => doneLessons.has(l.id)).length;
    const btn = document.createElement("button");
    btn.className = "glass course-card" + (doneCnt === c.lessons.length ? " done" : "");
    btn.innerHTML = `
      <div class="card-top">
        <span>${c.title}</span>
        <span class="card-badge">${doneCnt}/${c.lessons.length} уроков</span>
      </div>
      <small>${c.desc}</small>
    `;
    btn.onclick = () => openCourse(c);
    list.appendChild(btn);
  });

  const revBtn = document.getElementById("reviewBtn");
  document.getElementById("reviewCount").textContent = mistakeWords.length;
  revBtn.disabled = mistakeWords.length === 0;
}

function renderDictList(filter = "") {
  const allCourseWords = COURSES.flatMap(c => c.lessons.flatMap(l => l.words));
  const learnedList = allCourseWords.filter(w => learnedWords.has(w.en));
  const customList = JSON.parse(localStorage.getItem("en_custom_dict") || "[]");
  const combined = [...customList, ...learnedList];

  document.getElementById("dictTotal").textContent = combined.length;
  const q = filter.trim().toLowerCase();
  const filtered = q
    ? combined.filter(w => w.en.toLowerCase().includes(q) || w.ru.toLowerCase().includes(q))
    : combined;

  const list = document.getElementById("dictList");
  list.innerHTML = "";

  if (!filtered.length) {
    list.innerHTML = `
      <div class="glass course-card" style="text-align:center; padding:24px">
        <b>${combined.length ? "Ничего не найдено" : "Ваш словарик пока пуст"}</b>
        <small>${combined.length ? "Попробуйте другой запрос" : "Пройдите первый урок или сохраните фразу из голосового переводчика!"}</small>
      </div>
    `;
    return;
  }

  filtered.forEach(w => {
    const row = document.createElement("div");
    row.className = "glass dict-row";
    const safeEn = w.en.replace(/'/g, "\\'");
    row.innerHTML = `
      <div class="dict-info">
        <span class="dict-en">${w.en} <span class="dict-tr">[ ${w.tr} ]</span></span>
        <span class="dict-ru">${w.ru}</span>
        <small style="color:var(--text-muted); font-size:12px">${w.chunk || ""}</small>
      </div>
      <button class="icon-btn" onclick="speakEn('${safeEn}', false)">🔊</button>
    `;
    list.appendChild(row);
  });
}

function openDict() {
  document.getElementById("dictSearch").value = "";
  renderDictList("");
  switchScreen("dictScreen");
}


function openCourse(course) {
  activeCourse = course;
  document.getElementById("courseTitle").textContent = course.title;
  const list = document.getElementById("lessonList");
  list.innerHTML = "";

  course.lessons.forEach(lesson => {
    const isDone = doneLessons.has(lesson.id);
    const btn = document.createElement("button");
    btn.className = "glass course-card" + (isDone ? " done" : "");
    btn.innerHTML = `
      <div class="card-top">
        <span>${lesson.title}</span>
        <span class="card-badge">${isDone ? "✓ Пройдено" : lesson.words.length + " слов"}</span>
      </div>
      <small>Слова урока: ${lesson.words.map(w => w.en).join(", ")}</small>
    `;
    btn.onclick = () => startLesson(lesson);
    list.appendChild(btn);
  });

  switchScreen("courseScreen");
}

function startLesson(lesson) {
  isReviewMode = false;
  activeLesson = lesson;
  steps = [];

  steps.push({ type: "rule", lesson });

  const batches = [
    lesson.words.slice(0, 3),
    lesson.words.slice(3, 6),
    lesson.words.slice(6)
  ].filter(b => b.length > 0);

  batches.forEach((batch, bIdx) => {
    const tag = `Порция ${bIdx + 1} из ${batches.length}`;
    batch.forEach(w => steps.push({ type: "card", word: w, tag }));
    batch.forEach(w => steps.push({ type: "spell", word: w, tag }));
    [...batch].sort(() => Math.random() - 0.5).forEach(w => {
      steps.push({ type: "listen", word: w, pool: lesson.words, tag });
    });
    [...batch].sort(() => Math.random() - 0.5).forEach(w => {
      steps.push({ type: "reverse", word: w, pool: lesson.words, tag });
    });
  });

  steps.push({ type: "story", lesson });

  stepIdx = 0;
  switchScreen("lessonScreen");
  renderStep();
}

function startReview() {
  if (!mistakeWords.length) return;
  isReviewMode = true;
  activeLesson = null;
  const allWords = COURSES.flatMap(c => c.lessons.flatMap(l => l.words));
  steps = [];

  mistakeWords.slice(0, 6).forEach(w => {
    steps.push({ type: "spell", word: w, tag: "Работа над ошибками" });
    steps.push({ type: "reverse", word: w, pool: allWords, tag: "Работа над ошибками" });
  });

  stepIdx = 0;
  switchScreen("lessonScreen");
  renderStep();
}

function nextStep() {
  stepIdx++;
  if (stepIdx < steps.length) renderStep();
  else finishLesson();
}

function finishLesson() {
  playTone(680, 0.22);
  speakMasha("finish");

  if (!isReviewMode && activeLesson) {
    activeLesson.words.forEach(w => learnedWords.add(w.en));
    doneLessons.add(activeLesson.id);
    saveProgress();
    document.getElementById("winSummary").textContent =
      `Занятие «${activeLesson.title}» пройдено! Все ${activeLesson.words.length} слов записаны в ваш словарик.`;
  } else {
    document.getElementById("winSummary").textContent =
      "Работа над ошибками завершена! Сложные слова успешно закреплены.";
  }
  document.getElementById("winModal").classList.add("open");
}

function renderStep() {
  const step = steps[stepIdx];
  const pct = Math.round(((stepIdx + 1) / steps.length) * 100);
  document.getElementById("lessonProgress").style.width = `${pct}%`;
  document.getElementById("stepBadge").textContent = `${stepIdx + 1}/${steps.length}`;

  const stage = document.getElementById("stageArea");
  stage.innerHTML = "";
  const card = document.createElement("div");
  card.className = "glass task-card";

  if (step.type === "rule") {
    const l = step.lesson;
    card.innerHTML = `
      <span class="stage-tag">👩‍🏫 Слово репетитора перед занятием</span>
      <div class="word-center">
        <h3 style="margin:4px 0; font-size:20px">${l.title}</h3>
        <p style="font-size:13px; color:var(--text-muted); margin:0">Сегодня изучим ${l.words.length} слов маленькими порциями</p>
      </div>
      <div class="tutor-box">
        <b style="color:var(--cyan); display:block; margin-bottom:6px">📌 Главное правило урока:</b>
        ${l.rule || "Внимательно слушайте произношение и запоминайте слова через ассоциации!"}
      </div>
      <div class="chunk-box" style="font-size:13px">
        <b>План занятия:</b><br>
        1. Знакомство с 2–3 словами и запоминалками<br>
        2. Диктант по буквам (как в тетради)<br>
        3. Понимание на слух и перевод в речь<br>
        4. Закрепление в живой истории
      </div>
      <button class="primary-btn" id="btnStartTutor">Начать занятие →</button>
    `;
    stage.appendChild(card);
    document.getElementById("btnStartTutor").onclick = () => { playTone(540, 0.06); nextStep(); };
  }

  else if (step.type === "card") {
    const w = step.word;
    const [chunkEn, chunkRu] = w.chunk.split(" — ");
    card.innerHTML = `
      <span class="stage-tag">📖 ${step.tag} • Новое слово</span>
      <div class="word-center">
        <p class="en-word">${w.en}</p>
        <p class="tr-word">[ ${w.tr} ]</p>
        <p class="ru-word">${w.ru}</p>
      </div>
      <div class="audio-row">
        <button class="audio-btn" id="btnNormal">🔊 Обычный темп</button>
        <button class="audio-btn" id="btnSlow">🐌 Медленно</button>
      </div>
      <div class="hook-box">
        <span class="hook-title">🧠 Запоминалка по созвучию:</span>
        ${w.hook}
      </div>
      <div class="chunk-box">
        <b>Пример в речи:</b> ${chunkEn} — <i>${chunkRu}</i><br>
        <div style="margin-top:5px; font-size:12.5px; color:var(--text-sub)"><b>💡 Заметка:</b> ${w.tip}</div>
        <button class="icon-btn" id="btnChunk" style="margin-top:7px">🔊 Послушать фразу</button>
      </div>
      <button class="primary-btn" id="btnNext">Записал в память →</button>
    `;
    stage.appendChild(card);

    speakEn(w.en, false);
    document.getElementById("btnNormal").onclick = () => speakEn(w.en, false);
    document.getElementById("btnSlow").onclick = () => speakEn(w.en, true);
    document.getElementById("btnChunk").onclick = () => speakEn(chunkEn, false);
    document.getElementById("btnNext").onclick = () => { playTone(520, 0.06); nextStep(); };
  }

  else if (step.type === "spell") {
    const w = step.word;
    const letters = w.en.toUpperCase().split("");
    const shuffled = letters.map((ch, idx) => ({ ch, idx })).sort(() => Math.random() - 0.5);
    let picked = [];

    card.innerHTML = `
      <span class="stage-tag">✍️ ${step.tag} • Диктант по буквам</span>
      <div class="word-center">
        <p style="font-size:13.5px; color:var(--text-sub); margin:0 0 4px">Соберите английское слово по буквам:</p>
        <p class="ru-word" style="font-size:23px; margin-bottom:8px">${w.ru}</p>
        <div class="audio-row">
          <button class="audio-btn" id="btnNormal">🔊 Диктовка</button>
          <button class="audio-btn" id="btnHintLetter">💡 Подсказать букву</button>
        </div>
      </div>
      <div class="letter-slot" id="letterSlot"></div>
      <div class="letter-pool" id="letterPool"></div>
      <div style="display:flex; gap:8px">
        <button class="icon-btn" id="btnClear" style="flex:1">↺ Стереть</button>
        <button class="primary-btn" id="btnCheck" style="flex:2">Проверить</button>
      </div>
    `;
    stage.appendChild(card);

    speakEn(w.en, true);
    document.getElementById("btnNormal").onclick = () => speakEn(w.en, true);

    const slot = document.getElementById("letterSlot");
    const pool = document.getElementById("letterPool");

    function renderLetters() {
      slot.innerHTML = picked.length
        ? picked.map(x => `<span class="letter-btn" style="display:inline-flex;align-items:center;justify-content:center;border-color:var(--cyan)">${x.ch}</span>`).join("")
        : `<small style="color:var(--text-muted)">Нажимайте на буквы ниже по порядку</small>`;

      pool.innerHTML = "";
      shuffled.forEach(item => {
        const b = document.createElement("button");
        b.className = "letter-btn" + (picked.some(p => p.idx === item.idx) ? " used" : "");
        b.textContent = item.ch;
        b.onclick = () => {
          playTone(480, 0.04);
          picked.push(item);
          renderLetters();
        };
        pool.appendChild(b);
      });
    }
    renderLetters();

    document.getElementById("btnClear").onclick = () => { picked = []; renderLetters(); };
    document.getElementById("btnHintLetter").onclick = () => {
      const nextPos = picked.length;
      if (nextPos >= letters.length) return;
      const neededChar = letters[nextPos];
      const found = shuffled.find(item => item.ch === neededChar && !picked.some(p => p.idx === item.idx));
      if (found) { picked.push(found); renderLetters(); }
    };

    document.getElementById("btnCheck").onclick = () => {
      const attempt = picked.map(p => p.ch).join("");
      if (attempt === w.en.toUpperCase()) {
        playTone(680, 0.12);
        speakEn(w.en, false);
        removeMistake(w.en);
        showToast(`Верно! ${w.en} [${w.tr}]`);
        setTimeout(nextStep, 950);
      } else {
        playTone(250, 0.15);
        addMistake(w);
        showToast(`Несовпадение! Правильно: ${w.en.toUpperCase()}`);
        picked = [];
        renderLetters();
      }
    };
  }

  else if (step.type === "listen") {
    const w = step.word;
    const others = step.pool.filter(x => x.en !== w.en).sort(() => Math.random() - 0.5).slice(0, 2);
    const options = [w, ...others].sort(() => Math.random() - 0.5);

    card.innerHTML = `
      <span class="stage-tag">🎧 ${step.tag} • Восприятие на слух</span>
      <div class="word-center">
        <p style="font-size:14.5px; color:var(--text-sub); margin:0 0 10px">Послушайте слово и выберите перевод:</p>
        <div class="audio-row">
          <button class="audio-btn" id="btnNormal">🔊 Повторить</button>
          <button class="audio-btn" id="btnSlow">🐌 Медленно</button>
        </div>
      </div>
      <div class="options-col" id="optBox"></div>
      <div class="hook-box" id="hintBox" style="display:none">
        <span class="hook-title">💡 Подсказка репетитора:</span>
        ${w.hook}
      </div>
    `;
    stage.appendChild(card);

    speakEn(w.en, false);
    document.getElementById("btnNormal").onclick = () => speakEn(w.en, false);
    document.getElementById("btnSlow").onclick = () => speakEn(w.en, true);

    const optBox = document.getElementById("optBox");
    options.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "opt-btn";
      btn.textContent = opt.ru;
      btn.onclick = () => {
        if (opt.en === w.en) {
          btn.classList.add("correct");
          playTone(660, 0.1);
          removeMistake(w.en);
          showToast(`Точно! ${w.en} — ${w.ru}`);
          setTimeout(nextStep, 800);
        } else {
          btn.classList.add("wrong");
          playTone(260, 0.14);
          addMistake(w);
          document.getElementById("hintBox").style.display = "block";
          speakMasha("retry");
        }
      };
      optBox.appendChild(btn);
    });
  }

  else if (step.type === "reverse") {
    const w = step.word;
    const others = step.pool.filter(x => x.en !== w.en).sort(() => Math.random() - 0.5).slice(0, 2);
    const options = [w, ...others].sort(() => Math.random() - 0.5);

    card.innerHTML = `
      <span class="stage-tag">🗣️ ${step.tag} • Перевод с русского</span>
      <div class="word-center">
        <p style="font-size:14px; color:var(--text-sub); margin:0 0 6px">Как это сказать по-английски?</p>
        <p class="ru-word" style="font-size:25px">${w.ru}</p>
      </div>
      <div class="options-col" id="optBox"></div>
      <div class="hook-box" id="hintBox" style="display:none">
        <span class="hook-title">💡 Вспоминаем ассоциацию:</span>
        ${w.hook}
      </div>
    `;
    stage.appendChild(card);

    const optBox = document.getElementById("optBox");
    options.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "opt-btn";
      btn.innerHTML = `${opt.en} <small style="color:var(--cyan);font-weight:600">[${opt.tr}]</small>`;
      btn.onclick = () => {
        speakEn(opt.en, false);
        if (opt.en === w.en) {
          btn.classList.add("correct");
          playTone(680, 0.1);
          removeMistake(w.en);
          showToast("Отлично! Слово в активном запасе!");
          setTimeout(nextStep, 850);
        } else {
          btn.classList.add("wrong");
          playTone(260, 0.14);
          addMistake(w);
          document.getElementById("hintBox").style.display = "block";
        }
      };
      optBox.appendChild(btn);
    });
  }

  else if (step.type === "story") {
    const htmlStory = step.lesson.story.replace(
      /\[([a-zA-Z]+)\]/g,
      `<span class="story-word" onclick="speakEn('$1', false)">$1 🔊</span>`
    );
    card.innerHTML = `
      <span class="stage-tag">📖 Закрепление в живой истории</span>
      <p style="font-size:13.5px; color:var(--text-sub); margin:0">
        Прочитайте текст — нажимайте на изученные слова, чтобы услышать их в контексте:
      </p>
      <div class="story-text">${htmlStory}</div>
      <button class="primary-btn" id="btnFinishStory">Записать слова в словарик 📓</button>
    `;
    stage.appendChild(card);
    document.getElementById("btnFinishStory").onclick = nextStep;
  }
}

// --- НАВИГАЦИЯ, ПОИСК И НАСТРОЙКИ ---
document.getElementById("backHomeBtn").onclick = () => switchScreen("homeScreen");
document.getElementById("backDictBtn").onclick = () => switchScreen("homeScreen");
document.getElementById("backTransBtn").onclick = () => switchScreen("homeScreen");
document.getElementById("transBtn").onclick = () => switchScreen("transScreen");
document.getElementById("dictBtn").onclick = openDict;
document.getElementById("reviewBtn").onclick = startReview;
document.getElementById("dictSearch").oninput = (e) => renderDictList(e.target.value);

document.getElementById("exitLessonBtn").onclick = () => {
  if (isReviewMode) switchScreen("homeScreen");
  else openCourse(activeCourse);
};
document.getElementById("winContinueBtn").onclick = () => {
  document.getElementById("winModal").classList.remove("open");
  if (isReviewMode) switchScreen("homeScreen");
  else openCourse(activeCourse);
};

document.getElementById("aboutBtn").onclick = () => document.getElementById("aboutModal").classList.add("open");
document.getElementById("closeAboutBtn").onclick = () => document.getElementById("aboutModal").classList.remove("open");

const voiceBtn = document.getElementById("voiceToggle");
function updateVoiceIcon() { voiceBtn.textContent = voiceOn ? "🗣️" : "🤐"; }
voiceBtn.onclick = () => {
  voiceOn = !voiceOn;
  localStorage.setItem("en_voice", voiceOn ? "1" : "0");
  updateVoiceIcon();
  if (!voiceOn && "speechSynthesis" in window) window.speechSynthesis.cancel();
  showToast(voiceOn ? "Озвучка включена" : "Озвучка выключена");
};

const themeBtn = document.getElementById("themeToggle");
function applyTheme() {
  document.body.classList.toggle("light-theme", isLightTheme);
  themeBtn.textContent = isLightTheme ? "🌙" : "☀️";
}
themeBtn.onclick = () => {
  isLightTheme = !isLightTheme;
  localStorage.setItem("en_light_theme", isLightTheme ? "1" : "0");
  applyTheme();
  playTone(620, 0.06);
  showToast(isLightTheme ? "Включена светлая тема" : "Включена тёмная тема");
};

// --- СТАРТ ПРИЛОЖЕНИЯ ---
applyTheme();
updateVoiceIcon();
updateHomeUI();

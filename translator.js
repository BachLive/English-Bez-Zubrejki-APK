let transDir = "ru|en";
let lastTransResult = null;

const BASE_DICT = {
  "я": "I", "ты": "you", "вы": "you", "он": "he", "она": "she", "оно": "it",
  "мы": "we", "они": "they", "мой": "my", "моя": "my", "мое": "my", "моё": "my",
  "мои": "my", "твой": "your", "ваш": "your", "его": "his", "ее": "her", "её": "her",
  "наш": "our", "их": "their", "это": "this", "и": "and", "а": "and", "но": "but",
  "или": "or", "в": "in", "на": "on", "с": "with", "без": "without", "для": "for",
  "к": "to", "из": "from", "очень": "very", "не": "not", "да": "yes", "нет": "no",
  "привет": "hello", "здравствуйте": "hello", "пока": "goodbye", "спасибо": "thank you",
  "пожалуйста": "please", "извините": "excuse me", "хорошо": "good", "плохо": "bad",
  "мария": "Maria", "маша": "Masha", "алекс": "Alex", "александр": "Alexander",
  "анна": "Anna", "иван": "Ivan", "елена": "Elena", "ольга": "Olga", "дмитрий": "Dmitry"
};

function transliterateRuToEn(word) {
  const map = {
    а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",
    к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",
    х:"kh",ц:"ts",ч:"ch",ш:"sh",щ:"shch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya"
  };
  return word.split("").map(c => {
    const low = c.toLowerCase();
    const tr = map[low] !== undefined ? map[low] : c;
    return c !== low ? tr.charAt(0).toUpperCase() + tr.slice(1) : tr;
  }).join("");
}

function setTransDirection(dir) {
  transDir = dir;
  document.getElementById("dirRuEn").classList.toggle("active", dir === "ru|en");
  document.getElementById("dirEnRu").classList.toggle("active", dir === "en|ru");
  document.getElementById("transResultBox").style.display = "none";
}

function smartOfflineTranslate(query, dir) {
  const clean = query.trim().replace(/[.!?]+$/, "");
  const low = clean.toLowerCase();
  if (!low) return null;

  const allWords = COURSES.flatMap(c => c.lessons.flatMap(l => l.words));

  // 1. Точное совпадение слова или фразы из уроков
  for (const w of allWords) {
    const [chunkEn, chunkRu] = w.chunk.split(" — ");
    if (dir === "ru|en") {
      if (w.ru.toLowerCase() === low || chunkRu.toLowerCase() === low) {
        const res = w.ru.toLowerCase() === low ? w.en : chunkEn;
        return { text: res, en: res, ru: clean, tr: w.tr, note: `💡 ${w.hook}`, exact: true };
      }
    } else {
      if (w.en.toLowerCase() === low || chunkEn.toLowerCase() === low) {
        const res = w.en.toLowerCase() === low ? w.ru : chunkRu;
        return { text: res, en: w.en, ru: res, tr: w.tr, note: `💡 ${w.hook}`, exact: true };
      }
    }
  }

  // 2. Популярные речевые шаблоны (RU -> EN)
  if (dir === "ru|en") {
    const nameMatch = clean.match(/^(?:мо[её]\s+имя|меня\s+зовут)\s+(.+)$/i);
    if (nameMatch) {
      const rawName = nameMatch[1].trim();
      const enName = BASE_DICT[rawName.toLowerCase()] || transliterateRuToEn(rawName);
      const phrase = `My name is ${enName}`;
      return { text: phrase, en: phrase, ru: clean, tr: "май нэйм из...", note: "Фраза собрана по шаблону знакомства", exact: true };
    }
  }

  // 3. Умный пословный перевод по базе 384 слов + базовому словарю
  const tokens = clean.split(/\s+/);
  let matchedCount = 0;
  const translatedTokens = tokens.map(tok => {
    const pure = tok.replace(/[,:;()]/g, "").toLowerCase();
    if (dir === "ru|en") {
      if (BASE_DICT[pure]) { matchedCount++; return BASE_DICT[pure]; }
      const found = allWords.find(w => w.ru.toLowerCase().split(/\s*\/\s*/).includes(pure));
      if (found) { matchedCount++; return found.en.toLowerCase(); }
      if (/^[а-яё]+$/i.test(pure) && tok[0] === tok[0].toUpperCase()) {
        matchedCount++;
        return transliterateRuToEn(tok);
      }
      return tok;
    } else {
      const found = allWords.find(w => w.en.toLowerCase() === pure);
      if (found) { matchedCount++; return found.ru.split("/")[0].trim(); }
      const ruEntry = Object.entries(BASE_DICT).find(([, en]) => en.toLowerCase() === pure);
      if (ruEntry) { matchedCount++; return ruEntry[0]; }
      return tok;
    }
  });

  if (matchedCount > 0) {
    let joined = translatedTokens.join(" ");
    joined = joined.charAt(0).toUpperCase() + joined.slice(1);
    const enVal = dir === "ru|en" ? joined : clean;
    const ruVal = dir === "ru|en" ? clean : joined;
    return { text: joined, en: enVal, ru: ruVal, tr: "офлайн", note: "Переведено по встроенному словарю курса (без интернета)", exact: false };
  }

  return null;
}

async function fetchOnlineTranslation(text, dir) {
  const parts = dir.split("|");
  const sl = parts[0];
  const tl = parts[1];

  try {
    const gHost = "https://" + "https://googleapis.com";
    const gUrl = gHost + "/translate_a/single?client=gtx&sl=" + sl + "&tl=" + tl + "&dt=t&q=" + encodeURIComponent(text);
    const res = await fetch(gUrl);
    if (res.ok) {
      const data = await res.json();
      const combined = data && data[0] ? data[0].map(item => item[0]).join("") : "";
      if (combined) return combined;
    }
  } catch (e) {}

  const mHost = "https://" + "api.mymemory.translated.net";
  const mUrl = mHost + "/get?q=" + encodeURIComponent(text) + "&langpair=" + dir;
  const res2 = await fetch(mUrl);
  const data2 = await res2.json();
  return (data2 && data2.responseData && data2.responseData.translatedText) || null;
}

async function runTranslation() {
  const raw = document.getElementById("transInput").value.trim();
  if (!raw) {
    showToast("Сначала скажите или введите фразу!");
    return;
  }

  const box = document.getElementById("transResultBox");
  const modeTag = document.getElementById("transModeTag");
  const outEl = document.getElementById("transOutput");
  const extraEl = document.getElementById("transExtra");

  box.style.display = "block";
  modeTag.textContent = "⏳ Переводим...";
  outEl.textContent = "";
  extraEl.textContent = "";

  const offline = smartOfflineTranslate(raw, transDir);
  if (offline && offline.exact) {
    modeTag.textContent = "⚡ Найдено в базе курса (работает без интернета)";
    outEl.textContent = offline.text;
    extraEl.innerHTML = `Транскрипция: <b>[ ${offline.tr} ]</b><br>${offline.note}`;
    lastTransResult = { en: offline.en, ru: offline.ru, tr: offline.tr };
    speakEn(offline.en, false);
    return;
  }

  try {
    const translated = await fetchOnlineTranslation(raw, transDir);
    if (translated) {
      modeTag.textContent = "🌐 Онлайн-переводчик Bach";
      outEl.textContent = translated;
      const enText = transDir === "ru|en" ? translated : raw;
      const ruText = transDir === "ru|en" ? raw : translated;
      extraEl.textContent = "Нажмите «Озвучить», чтобы послушать правильное произношение.";
      lastTransResult = { en: enText, ru: ruText, tr: "перевод" };
      speakEn(enText, false);
      return;
    }
  } catch (e) {}

  if (offline) {
    modeTag.textContent = "📴 Офлайн-перевод по словарю курса";
    outEl.textContent = offline.text;
    extraEl.textContent = offline.note;
    lastTransResult = { en: offline.en, ru: offline.ru, tr: offline.tr };
    speakEn(offline.en, false);
  } else {
    modeTag.textContent = "📴 Нет подключения к интернету";
    outEl.textContent = "Слово не найдено в офлайн-словаре";
    extraEl.textContent = "Подключите интернет или попробуйте слова из уроков.";
    lastTransResult = null;
  }
}

window.onAndroidSpeechResult = function(text) {
  const micBtn = document.getElementById("micBtn");
  micBtn.classList.remove("recording");
  micBtn.textContent = "🎙️ Говорить";
  if (text) {
    document.getElementById("transInput").value = text;
    runTranslation();
  }
};

function startVoiceRecognition() {
  const lang = transDir === "ru|en" ? "ru-RU" : "en-US";
  const micBtn = document.getElementById("micBtn");

  if (window.AndroidSTT) {
    micBtn.classList.add("recording");
    micBtn.textContent = "👂 Слушаю...";
    window.AndroidSTT.listen(lang);
    return;
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    showToast("Голосовой ввод доступен в Android-версии приложения");
    return;
  }

  const rec = new SpeechRec();
  rec.lang = lang;
  micBtn.classList.add("recording");
  micBtn.textContent = "👂 Слушаю...";

  rec.onresult = (e) => {
    const text = e.results[0][0].transcript;
    window.onAndroidSpeechResult(text);
  };
  rec.onerror = () => {
    micBtn.classList.remove("recording");
    micBtn.textContent = "🎙️ Говорить";
    showToast("Не удалось расслышать, попробуйте ещё раз");
  };
  rec.onend = () => {
    micBtn.classList.remove("recording");
    micBtn.textContent = "🎙️ Говорить";
  };
  rec.start();
}

document.getElementById("dirRuEn").onclick = () => setTransDirection("ru|en");
document.getElementById("dirEnRu").onclick = () => setTransDirection("en|ru");
document.getElementById("doTransBtn").onclick = runTranslation;
document.getElementById("micBtn").onclick = startVoiceRecognition;

document.getElementById("speakTransBtn").onclick = () => {
  if (lastTransResult) speakEn(lastTransResult.en, false);
};

document.getElementById("saveTransBtn").onclick = () => {
  if (!lastTransResult) return;
  const custom = JSON.parse(localStorage.getItem("en_custom_dict") || "[]");
  if (!custom.some(x => x.en.toLowerCase() === lastTransResult.en.toLowerCase())) {
    custom.unshift({
      en: lastTransResult.en,
      tr: lastTransResult.tr,
      ru: lastTransResult.ru,
      chunk: "Добавлено из переводчика"
    });
    localStorage.setItem("en_custom_dict", JSON.stringify(custom));
    playTone(660, 0.1);
    showToast("Сохранено в «Мой словарик»!");
  } else {
    showToast("Это слово уже есть в словарике");
  }
};

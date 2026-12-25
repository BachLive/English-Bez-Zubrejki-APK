const MASHA_PRAISE = [
  "Отлично! Прямо как носитель языка!",
  "В яблочко! Память работает на пятёрку.",
  "Супер! Это слово теперь точно не забудется.",
  "Браво! Двигаемся дальше.",
  "Красота! У тебя отличный слух."
];

const MASHA_RETRY = [
  "Почти! Вспомни весёлую подсказку и попробуй ещё раз.",
  "Ничего страшного, сейчас закрепим это слово получше!",
  "Ой, промах! Давай послушаем ассоциацию."
];

const MASHA_FINISH = [
  "Урок пройден! Твоя бабочка стала ещё ярче!",
  "Блестящая работа! Ещё один шаг к свободному английскому."
];

let voiceOn = localStorage.getItem("en_voice") !== "0";

function speakText(text, lang = "en-US", rate = 0.95, pitch = 1.0) {
  if (!voiceOn || !text) return;

  // 1. Если запущено как Android APK
  if (window.AndroidTTS) {
    if (window.AndroidTTS.speakLang) {
      window.AndroidTTS.speakLang(text, lang, rate, pitch);
    } else {
      window.AndroidTTS.speak(text, rate, pitch);
    }
    return;
  }

  // 2. Если запущено в браузере на компьютере
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  utter.rate = rate;
  utter.pitch = pitch;

  const voices = window.speechSynthesis.getVoices();
  const prefix = lang.slice(0, 2).toLowerCase();
  const matched = voices.filter(v => v.lang.toLowerCase().startsWith(prefix));
  const best =
    matched.find(v => /natural|google|svetlana|aria|jenny|daniel/i.test(v.name)) ||
    matched[0];
  if (best) utter.voice = best;

  window.speechSynthesis.speak(utter);
}

function speakEn(text, slow = false) {
  speakText(text, "en-US", slow ? 0.62 : 0.95, 1.0);
}

function speakRu(text) {
  speakText(text, "ru-RU", 0.98, 1.04);
}

function speakMasha(type) {
  const map = { praise: MASHA_PRAISE, retry: MASHA_RETRY, finish: MASHA_FINISH };
  const list = map[type];
  if (!list) return;
  const phrase = list[Math.floor(Math.random() * list.length)];
  speakRu(phrase);
}

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  window.speechSynthesis.getVoices();
}

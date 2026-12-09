
(() => {
"use strict";

const $ = (id) => document.getElementById(id);
const LETTERS = ["A", "B", "C", "D"];
const DURATION = 50 * 60;

let student = { name: "", className: "" };
let subject = "";
let current = 0;
let answers = [];
let doubts = [];
let violations = 0;
let secondsLeft = DURATION;
let startedAt = 0;
let timerId = null;
let warningOpen = false;
let examActive = false;
let lastViolationAt = 0;
let audioContext = null;
let alarmOscillator = null;
let alarmGain = null;
let alarmPulseId = null;
let resultSubmitted = false;

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  $(id).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showModal(id) {
  $(id).classList.remove("hidden");
}

function hideModal(id) {
  $(id).classList.add("hidden");
}

function subjectLabel() {
  return subject === "ipas" ? "IPAS" : "Bahasa Sunda";
}

function getQuestions() {
  return window.EXAMBRO_QUESTIONS[subject] || [];
}

function getQuestionCount() {
  return getQuestions().length;
}

$("identity-form").addEventListener("submit", e => {
  e.preventDefault();

  const name = $("student-name").value.trim();
  const className = $("student-class").value.trim();

  if (!name || !className) return;

  student = { name, className };

  $("welcome-name").textContent = name;
  $("welcome-class").textContent = "Kelas " + className;
  $("student-avatar").textContent = name.charAt(0).toUpperCase();

  showScreen("screen-subject");
});

$("change-identity").addEventListener("click", () => {
  $("student-name").value = student.name;
  $("student-class").value = student.className;
  showScreen("screen-login");
});

document.querySelectorAll(".start-subject").forEach(btn => {
  btn.addEventListener("click", () => {
    subject = btn.dataset.subject;

    $("confirm-title").textContent =
      "Sudah siap mengerjakan " + subjectLabel() + "?";

    $("confirm-description").textContent =
      "Ujian " + subjectLabel() + " berlangsung selama 50 menit dan terdiri dari " +
      getQuestionCount() + " soal.";

    showModal("confirm-modal");
  });
});

$("cancel-start").addEventListener("click", () => {
  hideModal("confirm-modal");
});

$("confirm-start").addEventListener("click", async () => {
  hideModal("confirm-modal");
  resetExam();

  try {
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch (e) {
    // Fullscreen bisa ditolak browser; ujian tetap dapat dimulai.
  }

  beginExam();
});

function resetExam() {
  const total = getQuestionCount();

  current = 0;
  answers = Array(total).fill(null);
  doubts = Array(total).fill(false);

  violations = 0;
  secondsLeft = DURATION;
  warningOpen = false;
  resultSubmitted = false;
  lastViolationAt = 0;

  try {
    sessionStorage.removeItem("exambro-session");
  } catch (e) {}
}

function beginExam() {
  if (!getQuestionCount()) {
    alert("Soal untuk mata pelajaran ini belum tersedia.");
    return;
  }

  examActive = true;
  startedAt = Date.now();

  $("exam-title").textContent = subjectLabel();
  $("exam-student").textContent =
    student.name + " · Kelas " + student.className;

  showScreen("screen-exam");

  renderQuestion();
  renderNavigation();
  updateTimer();

  clearInterval(timerId);

  timerId = setInterval(() => {
    if (!examActive || warningOpen) return;

    secondsLeft--;
    updateTimer();
    saveSession();

    if (secondsLeft <= 0) {
      submitExam("Waktu habis");
    }
  }, 1000);

  saveSession();
}

function updateTimer() {
  const m = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
  const s = (secondsLeft % 60).toString().padStart(2, "0");

  $("timer").textContent = m + ":" + s;
  $("timer").style.color = secondsLeft <= 300 ? "#dc3545" : "";
}

function renderQuestion() {
  const questions = getQuestions();
  const q = questions[current];
  const total = questions.length;

  if (!q) return;

  $("question-count").textContent =
    `SOAL ${current + 1} DARI ${total}`;

  $("question-text").textContent = q.q;

  $("progress-fill").style.width =
    `${((current + 1) / total) * 100}%`;

  $("mark-doubt").classList.toggle("marked", doubts[current]);

  $("mark-doubt").textContent = doubts[current]
    ? "★ Ditandai ragu-ragu"
    : "☆ Tandai ragu-ragu";

  const list = $("answer-options");
  list.innerHTML = "";

  q.options.forEach((option, index) => {
    const el = document.createElement("button");

    el.type = "button";
    el.className =
      "answer-option" +
      (answers[current] === index ? " selected" : "");

    el.innerHTML = `<span class="option-letter">${LETTERS[index]}</span><span></span>`;
    el.querySelector("span:last-child").textContent = option;

    el.addEventListener("click", () => {
      answers[current] = index;
      renderQuestion();
      renderNavigation();
      saveSession();
    });

    list.appendChild(el);
  });

  $("prev-question").disabled = current === 0;
  $("prev-question").style.opacity = current === 0 ? ".45" : "1";

  $("next-question").textContent =
    current === total - 1 ? "Ke soal pertama ↻" : "Selanjutnya →";
}

function renderNavigation() {
  const nav = $("question-numbers");
  nav.innerHTML = "";

  answers.forEach((answer, i) => {
    const b = document.createElement("button");

    b.className =
      "number-btn" +
      (answer !== null ? " answered" : "") +
      (doubts[i] ? " doubt" : "") +
      (i === current ? " current" : "");

    b.textContent = i + 1;

    b.addEventListener("click", () => {
      current = i;
      renderQuestion();
      renderNavigation();
    });

    nav.appendChild(b);
  });

  $("answered-count").textContent =
    answers.filter(a => a !== null).length;

  $("unanswered-count").textContent =
    answers.filter(a => a === null).length;
}

$("prev-question").addEventListener("click", () => {
  if (current > 0) {
    current--;
    renderQuestion();
    renderNavigation();
  }
});

$("next-question").addEventListener("click", () => {
  const total = getQuestionCount();

  if (!total) return;

  current = (current + 1) % total;
  renderQuestion();
  renderNavigation();
});

$("mark-doubt").addEventListener("click", () => {
  doubts[current] = !doubts[current];

  renderQuestion();
  renderNavigation();
  saveSession();
});

$("finish-exam").addEventListener("click", () => {
  const unanswered = answers.filter(a => a === null).length;

  if (confirm(
    unanswered
      ? `Masih ada ${unanswered} soal yang belum dijawab. Yakin ingin menyelesaikan ujian?`
      : "Yakin ingin mengumpulkan jawaban ujian?"
  )) {
    submitExam("Diselesaikan peserta");
  }
});

function saveSession() {
  if (!examActive) return;

  const data = {
    student,
    subject,
    current,
    answers,
    doubts,
    violations,
    secondsLeft,
    startedAt
  };

  try {
    sessionStorage.setItem("exambro-session", JSON.stringify(data));
  } catch (e) {}
}

function stopAlarm() {
  const audio = $("warning-audio");

  audio.pause();
  audio.currentTime = 0;

  if (alarmOscillator) {
    try {
      alarmOscillator.stop();
    } catch (e) {}

    alarmOscillator = null;
  }

  if (alarmGain) {
    try {
      alarmGain.disconnect();
    } catch (e) {}

    alarmGain = null;
  }

  clearTimeout(alarmPulseId);
}

function startAlarm() {
  const audio = $("warning-audio");

  audio.loop = true;
  audio.play().catch(() => startWebAudioAlarm());

  setTimeout(() => {
    if (warningOpen && audio.paused && !alarmOscillator) {
      startWebAudioAlarm();
    }
  }, 350);
}

function startWebAudioAlarm() {
  if (!warningOpen || alarmOscillator) return;

  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;

    if (!Ctx) return;

    audioContext = audioContext || new Ctx();

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    alarmOscillator = audioContext.createOscillator();
    alarmGain = audioContext.createGain();

    alarmOscillator.type = "square";
    alarmOscillator.frequency.value = 880;
    alarmGain.gain.value = 0.045;

    alarmOscillator.connect(alarmGain);
    alarmGain.connect(audioContext.destination);
    alarmOscillator.start();

    let high = true;

    const pulse = () => {
      if (!alarmOscillator || !warningOpen) return;

      alarmOscillator.frequency.setTargetAtTime(
        high ? 880 : 660,
        audioContext.currentTime,
        0.04
      );

      high = !high;
      alarmPulseId = setTimeout(pulse, 320);
    };

    pulse();
  } catch (e) {}
}

function registerViolation(reason) {
  if (!examActive || warningOpen || resultSubmitted) return;

  const now = Date.now();

  if (now - lastViolationAt < 1800) return;

  lastViolationAt = now;
  violations++;

  saveSession();

  if (violations >= 3) {
    $("warning-title").textContent = "Batas pelanggaran tercapai!";
    $("warning-message").textContent =
      reason + " Ini adalah pelanggaran ke-3. Jawaban dikumpulkan otomatis.";

    $("violation-number").textContent = "3/3";

    warningOpen = true;
    showModal("warning-modal");
    startAlarm();

    setTimeout(() => {
      if (examActive && !resultSubmitted) {
        stopAlarm();
        hideModal("warning-modal");
        warningOpen = false;
        submitExam("Dikumpulkan otomatis karena 3 pelanggaran");
      }
    }, 1200);

    return;
  }

  warningOpen = true;

  $("warning-title").textContent = "Terdeteksi pelanggaran!";
  $("warning-message").textContent =
    reason + " Harap kembali fokus pada ujian.";

  $("violation-number").textContent = violations + "/3";

  showModal("warning-modal");
  startAlarm();
}

$("ack-warning").addEventListener("click", () => {
  stopAlarm();
  hideModal("warning-modal");
  warningOpen = false;
  saveSession();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    registerViolation("Kamu berpindah tab atau meninggalkan halaman ujian.");
  }
});

window.addEventListener("blur", () => {
  registerViolation("Jendela ujian kehilangan fokus.");
});

document.addEventListener("fullscreenchange", () => {
  if (examActive && !document.fullscreenElement) {
    registerViolation("Kamu keluar dari mode layar penuh.");
  }
});

function submitExam(reason) {
  if (resultSubmitted || !examActive) return;

  resultSubmitted = true;
  examActive = false;
  warningOpen = false;

  clearInterval(timerId);
  stopAlarm();

  const qs = getQuestions();
  const total = qs.length;

  const correct = answers.reduce((n, a, i) => {
    return n + (a === qs[i].answer ? 1 : 0);
  }, 0);

  const score = total ? Math.round(correct / total * 100) : 0;

  const elapsed = Math.max(
    0,
    Math.floor((Date.now() - startedAt) / 1000)
  );

  const duration = formatDuration(Math.min(elapsed, DURATION));

  $("result-greeting").textContent =
    score >= 80
      ? "Luar biasa, " + firstName() + "!"
      : score >= 60
        ? "Bagus, " + firstName() + "!"
        : "Tetap semangat, " + firstName() + "!";

  $("result-score").textContent = score;
  $("result-subject").textContent = subjectLabel();
  $("score-fill").style.width = score + "%";

  $("result-name").textContent = student.name;
  $("result-class").textContent = student.className;
  $("result-correct").textContent = correct + " dari " + total;
  $("result-wrong").textContent = (total - correct) + " soal";
  $("result-duration").textContent = duration;
  $("result-violations").textContent = violations + " kali";

  $("review-total").textContent = total + " soal";

  renderReview();

  hideModal("warning-modal");
  showScreen("screen-result");

  try {
    sessionStorage.removeItem("exambro-session");
  } catch (e) {}

  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

function firstName() {
  return student.name.trim().split(/\s+/)[0] || "Peserta";
}

function formatDuration(sec) {
  return `${Math.floor(sec / 60)} menit ${sec % 60} detik`;
}

function renderReview() {
  const root = $("review-list");
  root.innerHTML = "";

  getQuestions().forEach((q, i) => {
    const isCorrect = answers[i] === q.answer;

    const userText = answers[i] === null
      ? "Belum dijawab"
      : `${LETTERS[answers[i]]}. ${q.options[answers[i]]}`;

    const correctText =
      `${LETTERS[q.answer]}. ${q.options[q.answer]}`;

    const item = document.createElement("div");
    item.className = "review-item";

    const question = document.createElement("div");
    question.className = "review-q";
    question.textContent = `${i + 1}. ${q.q}`;

    const answer = document.createElement("div");
    answer.className = "review-answer";

    answer.innerHTML =
      `Jawaban kamu: <strong></strong> ` +
      `<span class="review-status ${isCorrect ? "correct-status" : "wrong-status"}">` +
      `${isCorrect ? "BENAR" : "BELUM TEPAT"}</span>` +
      `<br>Jawaban benar: <strong></strong>`;

    answer.querySelectorAll("strong")[0].textContent = userText;
    answer.querySelectorAll("strong")[1].textContent = correctText;

    const explanation = document.createElement("div");
    explanation.className = "explain";
    explanation.textContent = "Pembahasan: " + q.explanation;

    item.append(question, answer, explanation);
    root.appendChild(item);
  });
}

// Pulihkan sesi latihan jika halaman tidak sengaja dimuat ulang.
function restoreSavedSession() {
  let saved = null;

  try {
    saved = JSON.parse(sessionStorage.getItem("exambro-session") || "null");
  } catch (e) {}

  if (
    !saved ||
    !saved.student ||
    !saved.subject ||
    !Array.isArray(saved.answers)
  ) {
    return;
  }

  if (!window.EXAMBRO_QUESTIONS[saved.subject]) {
    try {
      sessionStorage.removeItem("exambro-session");
    } catch (e) {}
    return;
  }

  if (!confirm("Ditemukan sesi ujian yang belum selesai. Lanjutkan sesi sebelumnya?")) {
    try {
      sessionStorage.removeItem("exambro-session");
    } catch (e) {}
    return;
  }

  student = saved.student;
  subject = saved.subject;

  const total = getQuestionCount();

  current = Math.max(
    0,
    Math.min(total - 1, Number(saved.current) || 0)
  );

  answers = saved.answers.slice(0, total);

  while (answers.length < total) {
    answers.push(null);
  }

  doubts = Array.isArray(saved.doubts)
    ? saved.doubts.slice(0, total)
    : [];

  while (doubts.length < total) {
    doubts.push(false);
  }

  violations = saved.violations || 0;

  secondsLeft = typeof saved.secondsLeft === "number"
    ? saved.secondsLeft
    : DURATION;

  startedAt = saved.startedAt || Date.now();

  $("welcome-name").textContent = student.name;
  $("welcome-class").textContent = "Kelas " + student.className;

  $("student-avatar").textContent =
    (student.name || "A").charAt(0).toUpperCase();

  $("exam-title").textContent = subjectLabel();

  $("exam-student").textContent =
    student.name + " · Kelas " + student.className;

  examActive = true;

  showScreen("screen-exam");

  renderQuestion();
  renderNavigation();
  updateTimer();

  clearInterval(timerId);

  timerId = setInterval(() => {
    if (!examActive || warningOpen) return;

    secondsLeft--;
    updateTimer();
    saveSession();

    if (secondsLeft <= 0) {
      submitExam("Waktu habis");
    }
  }, 1000);
}

restoreSavedSession();

$("back-home").addEventListener("click", () => {
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }

  $("student-name").value = "";
  $("student-class").value = "";

  student = { name: "", className: "" };
  subject = "";

  showScreen("screen-login");
});

})();

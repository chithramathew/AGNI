// AGNI PWA. Same contract, same seed, same algorithms as the native apps: the
// core modules in js/core are the ones the node test suite exercises.
import {
  Srs, GRADE, Grading, Xp, OutboxPolicy, Redact, Routing, ROUTE, MODE, Consent,
  PURPOSES, emptyConsent, applyConsentChange,
} from "./core/index.js";
import { openDb, putDocument, allDocuments, allOps, removeOp, saveOp, getMeta, setMeta, wipe } from "./db.js";

const state = {
  db: null,
  courses: [],
  view: "learn",
  consent: emptyConsent(),
  online: navigator.onLine,
  progress: {},
  notes: [],
  cards: [],
  xp: 0,
  streak: 0,
  deviceId: "",
  messages: [],
  tutorMode: MODE.PREFER_LOCAL,
  quiz: null,
};

const el = (id) => document.getElementById(id);
const nowIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const POLICY_VERSION = "2026-12-01";

const TABS = [
  ["learn", "Learn"],
  ["practice", "Practice"],
  ["notes", "Notes"],
  ["tutor", "Tutor"],
  ["privacy", "Privacy"],
];

// ── bootstrap ───────────────────────────────────────────────────────────────
async function boot() {
  state.db = await openDb();
  state.deviceId = (await getMeta(state.db, "deviceId")) ?? uuid();
  await setMeta(state.db, "deviceId", state.deviceId);
  state.consent = (await getMeta(state.db, "consent")) ?? emptyConsent();
  state.xp = (await getMeta(state.db, "xp")) ?? 0;
  state.streak = (await getMeta(state.db, "streak")) ?? 0;
  state.messages = (await getMeta(state.db, "messages")) ?? [];

  const response = await fetch("curriculum.json").catch(() => null);
  if (response?.ok) {
    const bundle = await response.json();
    state.courses = bundle.courses;
  }

  renderTabs();
  window.addEventListener("online", () => { state.online = true; renderStatus(); });
  window.addEventListener("offline", () => { state.online = false; renderStatus(); });

  if (!Consent.canUse("app", state.consent)) renderOnboarding();
  else await render();
  renderStatus();
  await registerServiceWorker();
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try { await navigator.serviceWorker.register("sw.js"); } catch { /* offline-first, not required */ }
}

function renderTabs() {
  const nav = el("tabs");
  nav.innerHTML = "";
  for (const [key, label] of TABS) {
    const button = document.createElement("button");
    button.textContent = label;
    button.setAttribute("aria-selected", String(state.view === key));
    button.onclick = async () => { state.view = key; renderTabs(); await render(); };
    nav.appendChild(button);
  }
}

function renderStatus() {
  const status = el("status");
  status.textContent = state.online ? "online" : "offline";
  status.className = `status ${state.online ? "" : "offline"}`;
}

// ── onboarding ──────────────────────────────────────────────────────────────
function renderOnboarding() {
  const app = el("app");
  app.innerHTML = `
    <h1>AGNI</h1>
    <p class="muted">Open source learning intelligence. Learn and revise offline — the AI is optional.</p>
    <div class="card">
      <h3>Your data, your call</h3>
      <p class="muted">Nothing optional is switched on until you switch it on. You can withdraw any of
      this later in the privacy centre, and withdrawal takes effect immediately.</p>
    </div>
    <div class="card" id="purposes"></div>
    <button class="primary" id="continue">Continue with these choices</button>
    <p class="muted" style="font-size:11px">Policy version ${POLICY_VERSION} · Full text in the privacy page.
    Everything is stored in this browser; export or delete it at any time.</p>
  `;

  const list = el("purposes");
  const labels = {
    core_local: ["On-device learning (required)", "Lessons, quizzes, flashcards and notes are stored in this browser."],
    cloud_ai: ["Cloud AI", "Sends your question (personal details removed) to a model. Off means the tutor uses your offline library."],
    analytics: ["Usage analytics", "Anonymous feature counts. No content, no identifiers."],
    crash: ["Crash reports", "An error report when the app fails."],
    personalisation: ["Personalised practice", "Uses progress and AI to choose what to practise next."],
  };
  for (const purpose of PURPOSES) {
    const row = document.createElement("label");
    row.className = "toggle-row";
    row.innerHTML = `
      <span class="text"><strong>${labels[purpose][0]}</strong><br><span class="muted">${labels[purpose][1]}</span></span>
      <input type="checkbox" ${purpose === "core_local" ? "checked disabled" : ""} data-purpose="${purpose}" />
    `;
    row.querySelector("input").addEventListener("change", (event) => {
      state.consent = applyConsentChange(state.consent, { [event.target.dataset.purpose]: event.target.checked });
    });
    list.appendChild(row);
  }

  el("continue").onclick = async () => {
    if (!state.consent.core_local) state.consent.core_local = true;
    await setMeta(state.db, "consent", state.consent);
    await render();
  };
}

// ── writes ──────────────────────────────────────────────────────────────────
async function write(collection, docId, payload) {
  const updatedAt = nowIso();
  const doc = { collection, docId, json: JSON.stringify(payload), updatedAt, deleted: false, dirty: true };
  const op = {
    opId: uuid(), collection, docId, kind: "set", payload, baseUpdatedAt: updatedAt,
    createdAt: Date.now(), deviceId: state.deviceId, tries: 0, nextAttemptAt: 0, dead: false,
  };
  await putDocument(state.db, doc, op);
  await renderPending();
}

async function award(amount) {
  if (amount <= 0) return;
  state.xp += amount;
  await setMeta(state.db, "xp", state.xp);
  const today = new Date().toISOString().slice(0, 10);
  const lastActive = await getMeta(state.db, "lastActive");
  const update = Xp.updateStreak(lastActive, today, state.streak);
  state.streak = update.streak;
  await setMeta(state.db, "streak", state.streak);
  await setMeta(state.db, "lastActive", today);
  toast(`+${amount} XP`);
}

function toast(text) {
  const node = document.createElement("div");
  node.className = "card";
  node.style.cssText = "position:fixed;bottom:64px;left:18px;right:18px;z-index:20;text-align:center";
  node.textContent = text;
  document.body.appendChild(node);
  setTimeout(() => node.remove(), 1800);
}

async function renderPending() {
  const ops = await allOps(state.db);
  el("pending").textContent = ops.length ? `${ops.length} queued` : "all changes saved";
}

// ── render ──────────────────────────────────────────────────────────────────
async function render() {
  if (!Consent.canUse("app", state.consent)) return renderOnboarding();
  await loadState();
  const app = el("app");
  app.innerHTML = "";
  const view = { learn: renderLearn, practice: renderPractice, notes: renderNotes, tutor: renderTutor, privacy: renderPrivacy }[state.view];
  view(app);
  renderTabs();
  await renderPending();
}

async function loadState() {
  const progressDocs = await allDocuments(state.db, "progress");
  state.progress = Object.fromEntries(progressDocs.map((doc) => {
    const payload = JSON.parse(doc.json);
    return [payload.lessonId, payload];
  }));
  state.notes = (await allDocuments(state.db, "notes")).map((doc) => JSON.parse(doc.json));
  state.cards = (await allDocuments(state.db, "cards")).map((doc) => JSON.parse(doc.json));
}

function statsCard() {
  const due = dueCards().length;
  const total = state.courses.reduce((sum, course) => sum + course.chapters.reduce((s, c) => s + c.lessons.length, 0), 0);
  const done = Object.values(state.progress).filter((p) => p.completed).length;
  return `
    <div class="card">
      <div class="stats">
        <div><div class="value">${Xp.levelFor(state.xp)}</div><div class="label">level</div></div>
        <div><div class="value">${state.xp}</div><div class="label">XP</div></div>
        <div><div class="value">${state.streak}</div><div class="label">streak</div></div>
        <div><div class="value">${due}</div><div class="label">due</div></div>
      </div>
      <div class="bar"><i style="width:${Math.round(Xp.progressToNextLevel(state.xp) * 100)}%"></i></div>
      <div class="muted" style="font-size:11px">${done}/${total} lessons complete on this device</div>
    </div>`;
}

function renderLearn(app) {
  app.innerHTML = `<h1>Your learning today</h1>${statsCard()}<h2>Courses</h2><div id="courses"></div>`;
  const container = el("courses");
  for (const course of state.courses) {
    const lessons = course.chapters.flatMap((c) => c.lessons);
    const done = lessons.filter((l) => state.progress[l.id]?.completed).length;
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h3>${course.title}</h3>
      <p class="muted">${course.description}</p>
      <div class="bar"><i style="width:${lessons.length ? (done / lessons.length) * 100 : 0}%"></i></div>
      <ul class="lessons"></ul>`;
    const list = card.querySelector("ul.lessons");
    for (const lesson of lessons) {
      const item = document.createElement("li");
      const complete = state.progress[lesson.id]?.completed;
      item.innerHTML = `<span class="${complete ? "tick" : ""}">${complete ? "✓" : "○"}</span>
        <span><strong>${lesson.title}</strong><br><span class="muted">${lesson.summary}</span></span>`;
      item.onclick = () => renderLesson(app, course, lesson);
      list.appendChild(item);
    }
    const quiz = course.chapters.find((c) => c.quiz)?.quiz;
    if (quiz) {
      const button = document.createElement("button");
      button.className = "ghost";
      button.textContent = `Quiz · ${quiz.questions.length} questions · ${quiz.durationMin} min`;
      button.style.marginTop = "10px";
      button.onclick = () => renderQuiz(app, quiz);
      card.appendChild(button);
    }
    container.appendChild(card);
  }
}

function renderLesson(app, course, lesson) {
  const complete = state.progress[lesson.id]?.completed;
  app.innerHTML = `
    <button class="ghost" id="back" style="width:auto;padding:6px 12px">← Back</button>
    <h1>${lesson.title}</h1>
    <p class="muted">${lesson.summary}</p>
    <div class="card">${markdown(lesson.content)}</div>
    <button class="primary" id="complete" ${complete ? "disabled" : ""}>
      ${complete ? "Completed ✓" : "Mark complete · +10 XP"}</button>`;
  el("back").onclick = () => render();
  el("complete").onclick = async () => {
    await write("progress", lesson.id, {
      lessonId: lesson.id, courseId: course.id, completed: true, progressPct: 100,
      updatedAt: nowIso(), deviceId: state.deviceId,
    });
    const award_ = Xp.awardLesson(0, Boolean(complete));
    await award(award_.awarded);
    await render();
  };
}

function markdown(text) {
  return text
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("### ")) return `<h3>${escapeHtml(trimmed.slice(4))}</h3>`;
      if (trimmed.startsWith("## ")) return `<h2>${escapeHtml(trimmed.slice(3))}</h2>`;
      if (trimmed.startsWith("# ")) return `<h1>${escapeHtml(trimmed.slice(2))}</h1>`;
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) return `<li>${escapeHtml(trimmed.slice(2))}</li>`;
      if (!trimmed) return "";
      return `<p>${escapeHtml(trimmed).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</p>`;
    })
    .join("");
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderQuiz(app, quiz) {
  const selected = {};
  let result = null;
  const draw = () => {
    app.innerHTML = `
      <button class="ghost" id="back" style="width:auto;padding:6px 12px">← Back</button>
      <h1>${quiz.title}</h1>
      <p class="muted">${quiz.questions.length} questions · +3 correct / −1 wrong · marked on this device</p>
      <div id="questions"></div>
      <div id="actions"></div>`;
    el("back").onclick = () => render();

    const container = el("questions");
    quiz.questions.forEach((question, index) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="muted" style="font-size:11px">Q${index + 1}</div><h3>${escapeHtml(question.prompt)}</h3>`;
      question.options.forEach((option, optionIndex) => {
        const button = document.createElement("button");
        button.className = "option";
        if (result) {
          if (optionIndex === question.correctIndex) button.classList.add("correct");
          else if (selected[question.id] === optionIndex) button.classList.add("wrong");
        } else if (selected[question.id] === optionIndex) button.classList.add("chosen");
        button.innerHTML = `<strong>${String.fromCharCode(65 + optionIndex)}</strong><span>${escapeHtml(option)}</span>`;
        button.onclick = () => { if (result) return; selected[question.id] = optionIndex; draw(); };
        card.appendChild(button);
      });
      if (result) {
        const answer = result.answers.find((a) => a.questionId === question.id);
        if (answer && !answer.correct) {
          const note = document.createElement("p");
          note.className = "muted";
          note.textContent = question.explanation;
          card.appendChild(note);
        }
      }
      container.appendChild(card);
    });

    const actions = el("actions");
    if (!result) {
      const button = document.createElement("button");
      button.className = "primary";
      const answered = Object.keys(selected).length;
      button.textContent = answered === quiz.questions.length ? "Submit — marked offline" : `${answered}/${quiz.questions.length} answered`;
      button.disabled = answered !== quiz.questions.length;
      button.onclick = () => {
        result = Grading.gradeQuiz(quiz.questions, quiz.questions.map((q) => selected[q.id] ?? null));
        persistAttempt(quiz, result, selected);
        draw();
      };
      actions.appendChild(button);
    } else {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<h3 style="color:${result.passed ? "var(--sage)" : "var(--alert)"}">
          ${result.passed ? "Passed" : "Not passed"}</h3>
        <p class="muted">${result.score}/${result.totalMarks} marks · ${result.correctCount} correct ·
          ${result.wrongCount} wrong · ${result.skippedCount} skipped</p>
        <span class="badge offline-cache">OFFLINE</span>`;
      actions.appendChild(card);
    }
  };
  draw();
}

async function persistAttempt(quiz, result, selected) {
  const now = nowIso();
  const id = uuid();
  await write("attempts", id, {
    id, quizId: quiz.id, title: quiz.title, score: result.score, totalMarks: result.totalMarks,
    correctCount: result.correctCount, wrongCount: result.wrongCount, skippedCount: result.skippedCount,
    passed: result.passed, answers: result.answers, durationSec: 0, createdAt: now, updatedAt: now,
  });
  if (result.passed) {
    const perfect = result.correctCount === quiz.questions.length;
    await award(Xp.awardQuiz(0, perfect).awarded);
  }
}

function dueCards() {
  const now = Date.now();
  return state.cards.filter((card) => {
    const due = card.srs.lastReview ? card.srs.lastReview + card.srs.scheduledDays * 86400000 : now;
    return due <= now;
  });
}

function renderPractice(app) {
  const due = dueCards();
  const card = due[0];
  app.innerHTML = `
    <h1>Flashcards</h1>
    <p class="muted">${due.length} due · ${state.cards.length} total · scheduled with FSRS-6 on this device</p>
    <div id="card-slot"></div>
    <div class="card">
      <h3>Add a card</h3>
      <input type="text" id="front" placeholder="Front" /><br /><br />
      <input type="text" id="back" placeholder="Back" /><br /><br />
      <button class="primary" id="add">Save card</button>
    </div>`;

  const slot = el("card-slot");
  if (card) {
    const box = document.createElement("div");
    box.className = "card";
    box.innerHTML = `<div class="muted" style="font-size:11px">FRONT</div><h3>${escapeHtml(card.front)}</h3>
      <div id="back" style="display:none"><div class="muted" style="font-size:11px">BACK</div><p>${escapeHtml(card.back)}</p></div>
      <p class="muted" id="hint">Tap to reveal</p>`;
    box.onclick = () => {
      box.querySelector("#back").style.display = "block";
      box.querySelector("#hint").style.display = "none";
      const grades = document.createElement("div");
      grades.style.cssText = "display:flex;gap:8px;margin-top:10px";
      for (const [label, grade] of [["Again", GRADE.AGAIN], ["Hard", GRADE.HARD], ["Good", GRADE.GOOD], ["Easy", GRADE.EASY]]) {
        const button = document.createElement("button");
        button.className = "ghost";
        button.textContent = label;
        button.onclick = async (event) => {
          event.stopPropagation();
          await reviewCard(card, grade);
          await render();
        };
        grades.appendChild(button);
      }
      box.appendChild(grades);
    };
    slot.appendChild(box);
  } else {
    slot.innerHTML = `<div class="card"><h3>${state.cards.length ? "Nothing due" : "No cards yet"}</h3>
      <p class="muted">${state.cards.length ? "You are caught up — the scheduler brings cards back at the right moment." : "Add a card to start a deck."}</p></div>`;
  }

  el("add").onclick = async () => {
    const front = el("front").value.trim();
    const back = el("back").value.trim();
    if (!front || !back) return;
    const now = nowIso();
    const id = uuid();
    await write("cards", id, {
      id, deckId: "my-deck", front, back, srs: Srs.newSrsState(), dueAt: now,
      createdAt: now, updatedAt: now,
    });
    await render();
  };
}

async function reviewCard(card, grade) {
  const now = Date.now();
  const srs = Srs.review(card.srs, grade, now);
  await write("cards", card.id, { ...card, srs, dueAt: new Date(Srs.dueAt(srs, now)).toISOString(), updatedAt: nowIso() });
  await award(Xp.awardFlashcards(0, 1).awarded);
}

function renderNotes(app) {
  app.innerHTML = `
    <h1>Notes</h1>
    <div class="card">
      <input type="text" id="title" placeholder="Title" /><br /><br />
      <textarea id="content" placeholder="Note (markdown)"></textarea><br /><br />
      <button class="primary" id="save">Save note</button>
    </div>
    <div id="list"></div>`;
  const list = el("list");
  if (!state.notes.length) {
    list.innerHTML = `<div class="card"><p class="muted">No notes yet. They are saved in this browser immediately and sync later.</p></div>`;
  }
  for (const note of state.notes) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<h3>${escapeHtml(note.title)}</h3><p class="muted">${escapeHtml(note.content.slice(0, 180))}</p>`;
    list.appendChild(card);
  }
  el("save").onclick = async () => {
    const title = el("title").value.trim() || "Untitled note";
    const content = el("content").value;
    const now = nowIso();
    const id = uuid();
    await write("notes", id, {
      id, title, content, summary: null, subject: "General", tags: [], pinned: false,
      createdAt: now, updatedAt: now,
    });
    await award(Xp.awardNote(0).awarded);
    await render();
  };
}

function renderTutor(app) {
  app.innerHTML = `
    <h1>Tutor</h1>
    <p class="muted">Every answer carries a badge: what served it, and whether that claim is verified.</p>
    <div class="card"><div class="chat" id="chat"></div></div>
    <div class="card">
      <textarea id="prompt" placeholder="Ask a question…"></textarea><br /><br />
      <button class="primary" id="send">Send</button>
    </div>`;
  const chat = el("chat");
  if (!state.messages.length) {
    chat.innerHTML = `<p class="muted">Try: "Explain photosynthesis like I am new to biology".</p>`;
  }
  for (const message of state.messages) {
    const node = document.createElement("div");
    node.className = `msg ${message.role}`;
    node.innerHTML = `${escapeHtml(message.content)}
      ${message.role === "assistant" ? `<div class="meta"><span class="badge ${message.receipt.route}">${message.receipt.verified ? "" : "EST · "}${message.receipt.route.toUpperCase()}</span><span>${escapeHtml(message.receipt.model)}</span></div>` : ""}`;
    chat.appendChild(node);
  }
  el("send").onclick = async () => {
    const prompt = el("prompt").value.trim();
    if (!prompt) return;
    state.messages.push({ role: "user", content: prompt });
    await setMeta(state.db, "messages", state.messages);
    render();

    const answer = await answerTutor(prompt);
    state.messages.push({ role: "assistant", content: answer.text, receipt: answer.receipt });
    await setMeta(state.db, "messages", state.messages);
    await award(Xp.awardTutor(0).awarded);
    render();
  };
}

/**
 * Browser routing. On-device means Chrome's built-in model when it exists; the
 * browser cannot prove it either, so that path is reported as an estimate. The
 * offline library path is provable and is what most users will hit.
 */
async function answerTutor(prompt) {
  const safe = Redact.redact(prompt);
  const localModel = await detectLocalModel();
  const decision = Routing.decideRoute({
    mode: state.tutorMode,
    cloudConsent: Boolean(state.consent.cloud_ai),
    coreConsent: Boolean(state.consent.core_local),
    onDeviceReady: localModel,
    online: state.online,
    promptChars: safe.length,
    localMaxChars: 2000,
    cloudBudgetRemaining: 0, // no backend configured in the PWA build: cloud is unavailable
  });

  if (decision.route === ROUTE.ON_DEVICE) {
    try {
      const text = await localModel.generate(safe);
      return { text, receipt: { route: "on_device", model: "browser-prompt-api", verified: false, reason: "serving_location_estimated" } };
    } catch {
      /* fall through to the offline library */
    }
  }

  const lessons = state.courses.flatMap((course) => course.chapters.flatMap((chapter) => chapter.lessons));
  const terms = safe.toLowerCase().split(/[^a-z0-9]+/).filter((term) => term.length > 3);
  let best = null;
  let bestScore = 0;
  for (const lesson of lessons) {
    const haystack = `${lesson.title} ${lesson.summary} ${lesson.content}`.toLowerCase();
    const score = terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
    if (score > bestScore) { best = lesson; bestScore = score; }
  }

  if (best && bestScore > 0) {
    return {
      text: `From your offline library — ${best.title}\n\n${best.summary}\n\n${best.content.slice(0, 600)}\n\n(No network call was made.)`,
      receipt: { route: "offline_cache", model: "offline-curriculum", verified: true, reason: "cached_answer" },
    };
  }
  return {
    text: "Nothing in the offline library matches that closely. Lessons, notes, quizzes and flashcards still work — try a cloud mode once this build has a backend configured.",
    receipt: { route: "offline_cache", model: "offline-curriculum", verified: true, reason: "cached_answer" },
  };
}

async function detectLocalModel() {
  if (!("ai" in window) || !window.ai?.languageModel) return null;
  try {
    const availability = await window.ai.languageModel.availability?.();
    if (availability && availability !== "available" && availability !== "readily") return null;
    const session = await window.ai.languageModel.create();
    return { generate: async (text) => (await session.prompt(text)) ?? "" };
  } catch {
    return null;
  }
}

function renderPrivacy(app) {
  const labels = {
    core_local: "On-device learning (required)",
    cloud_ai: "Cloud AI",
    analytics: "Usage analytics",
    crash: "Crash reports",
    personalisation: "Personalised practice",
  };
  app.innerHTML = `
    <h1>Privacy centre</h1>
    <p class="muted">Purpose-wise consent under India's DPDP Act 2023 and GDPR. Withdrawal is immediate.</p>
    <div class="card" id="toggles"></div>
    <div class="card">
      <h3>What is stored in this browser</h3>
      <p class="muted">${state.notes.length} notes · ${state.cards.length} cards · ${Object.keys(state.progress).length} progress records.
      No location, contacts or advertising identifier. The only identifier is a random per-install id used to order conflicting edits.</p>
    </div>
    <button class="primary" id="export">Export my data (JSON)</button><br /><br />
    <button class="ghost" id="delete">Delete everything on this device</button>
    <p class="muted" style="font-size:11px;margin-top:12px">Policy version ${POLICY_VERSION}. Full text:
      <a href="privacy.html" style="color:var(--ember)">privacy.html</a>.</p>`;

  const toggles = el("toggles");
  for (const purpose of PURPOSES) {
    const row = document.createElement("label");
    row.className = "toggle-row";
    row.innerHTML = `<span class="text">${labels[purpose]}</span>
      <input type="checkbox" data-purpose="${purpose}" ${state.consent[purpose] ? "checked" : ""}
        ${purpose === "core_local" ? "disabled" : ""} />`;
    row.querySelector("input").addEventListener("change", async (event) => {
      state.consent = applyConsentChange(state.consent, { [event.target.dataset.purpose]: event.target.checked });
      await setMeta(state.db, "consent", state.consent);
      await render();
    });
    toggles.appendChild(row);
  }

  el("export").onclick = async () => {
    const payload = { exportedAt: nowIso(), schemaVersion: 1, consent: state.consent, xp: state.xp, streak: state.streak };
    for (const collection of ["progress", "attempts", "notes", "cards", "tutorMessages"]) {
      payload[collection] = await allDocuments(state.db, collection);
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "agni-export.json";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  el("delete").onclick = async () => {
    await wipe(state.db);
    state.notes = []; state.cards = []; state.progress = {}; state.messages = [];
    state.consent = emptyConsent();
    state.xp = 0; state.streak = 0;
    await setMeta(state.db, "deviceId", state.deviceId);
    await render();
  };
}

// Outbox flush: the PWA build has no backend configured, so this reports what is
// queued instead of pretending to sync. Wiring `syncPush` in is a one-function change.
async function flushOutbox() {
  const ops = await allOps(state.db);
  const now = Date.now();
  const ready = ops.filter((op) => OutboxPolicy.isReady(op, now));
  for (const op of ready) {
    await saveOp(state.db, { ...op, tries: op.tries, nextAttemptAt: now + 60_000 });
  }
  return ready.length;
}

window.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") flushOutbox();
});

boot();

package com.example.data.seed

import com.example.data.model.ActivityEvent
import com.example.data.model.Assignment
import com.example.data.model.ChatMessage
import com.example.data.model.CollaborativeNote
import com.example.data.model.Conversation
import com.example.data.model.Course
import com.example.data.model.CourseProgress
import com.example.data.model.Doubt
import com.example.data.model.DoubtAnswer
import com.example.data.model.Lesson
import com.example.data.model.LessonBlock
import com.example.data.model.LiveClass
import com.example.data.model.Quiz
import com.example.data.model.QuizQuestion
import com.example.data.model.StudyNote
import com.example.data.model.Submission
import com.example.data.model.UserProfile
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class AgniSeedBundle(
    val users: List<UserProfile>,
    val courses: List<Course>,
    val lessons: List<Lesson>,
    val quizzes: List<Quiz>,
    val progress: List<CourseProgress>,
    val conversations: List<Conversation>,
    val messages: List<ChatMessage>,
    val assignments: List<Assignment>,
    val submissions: List<Submission>,
    val doubts: List<Doubt>,
    val liveClasses: List<LiveClass>,
    val notes: List<StudyNote>,
    val events: List<ActivityEvent>,
    val collabNotes: List<CollaborativeNote> = emptyList()
)

object AgniSeedData {
    const val SEED_VERSION = 22

    fun hashPassword(password: String): String {
        var h = 0
        for (ch in password) {
            h = h * 31 + ch.code
        }
        val unsigned = h.toLong() and 0xffffffffL
        return "h" + unsigned.toString(36)
    }

    fun dayKey(ts: Long): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        return sdf.format(Date(ts))
    }

    fun create(now: Long = System.currentTimeMillis()): AgniSeedBundle {
        val dayMs = 86_400_000L
        val hrMs = 3_600_000L
        val t1 = "usr_t1"
        val t2 = "usr_t2"
        val s1 = "usr_s1"
        val s2 = "usr_s2"
        val s3 = "usr_s3"
        val demoHash = hashPassword("demo123")

        val users = listOf(
            UserProfile(
                id = t1,
                email = "teacher@agni.app",
                name = "Priya Sharma",
                role = "teacher",
                passHash = demoHash,
                xp = 640,
                streak = 12,
                lastActiveDay = dayKey(now),
                badges = listOf("whiteboard", "helper"),
                createdAt = now - 90 * dayMs,
                updatedAt = now - 90 * dayMs
            ),
            UserProfile(
                id = t2,
                email = "marcus@agni.app",
                name = "Marcus Chen",
                role = "teacher",
                passHash = demoHash,
                xp = 410,
                streak = 4,
                lastActiveDay = dayKey(now),
                badges = emptyList(),
                createdAt = now - 60 * dayMs,
                updatedAt = now - 60 * dayMs
            ),
            UserProfile(
                id = s1,
                email = "student@agni.app",
                name = "Ada Okafor",
                role = "student",
                passHash = demoHash,
                xp = 320,
                streak = 5,
                lastActiveDay = dayKey(now),
                badges = listOf("first-lesson", "explorer"),
                createdAt = now - 45 * dayMs,
                curriculum = listOf("crs_docai", "crs_sr"),
                updatedAt = now - 45 * dayMs
            ),
            UserProfile(
                id = s2,
                email = "liang@agni.app",
                name = "Liang Wei",
                role = "student",
                passHash = demoHash,
                xp = 275,
                streak = 2,
                lastActiveDay = dayKey(now - dayMs),
                badges = listOf("first-lesson", "quiz-ace"),
                createdAt = now - 40 * dayMs,
                curriculum = listOf("crs_docai"),
                updatedAt = now - 40 * dayMs
            ),
            UserProfile(
                id = s3,
                email = "sofia@agni.app",
                name = "Sofia Rossi",
                role = "student",
                passHash = demoHash,
                xp = 150,
                streak = 0,
                lastActiveDay = dayKey(now - 3 * dayMs),
                badges = listOf("first-lesson"),
                createdAt = now - 30 * dayMs,
                curriculum = listOf("crs_ondevice", "crs_voice"),
                updatedAt = now - 30 * dayMs
            )
        )

        val courses = listOf(
            Course(
                id = "crs_docai",
                title = "Document AI — Chat With Your Sources",
                subject = "Document AI",
                emoji = "📄",
                grad = "Ecosystem",
                teacherId = t1,
                teacherName = "Priya Sharma",
                color0 = "#FF7A1A",
                color1 = "#B45309",
                description = "Five verified open-source projects that turn PDFs and papers into tutors, notebooks and quizzes — with citations and local-first privacy.",
                lessons = listOf("les_ot", "les_on", "les_nn", "les_ps", "les_qz"),
                quizIds = listOf("qz_docai"),
                published = true,
                updatedAt = now - 2 * dayMs,
                enrolled = listOf(s1, s2)
            ),
            Course(
                id = "crs_ondevice",
                title = "On-Device & Hybrid AI",
                subject = "On-Device/Hybrid",
                emoji = "⚡",
                grad = "Ecosystem",
                teacherId = t2,
                teacherName = "Marcus Chen",
                color0 = "#3DDC97",
                color1 = "#047857",
                description = "LLMs that never leave your machine: WebGPU inference, Chrome’s built-in Gemini Nano, and privacy-first side panels.",
                lessons = listOf("les_wl", "les_gn", "les_np", "les_bl"),
                quizIds = listOf("qz_ondevice"),
                published = true,
                updatedAt = now - 5 * dayMs,
                enrolled = listOf(s3)
            ),
            Course(
                id = "crs_sr",
                title = "Spaced Repetition Science",
                subject = "Spaced Repetition",
                emoji = "🔁",
                grad = "Ecosystem",
                teacherId = t1,
                teacherName = "Priya Sharma",
                color0 = "#FFB347",
                color1 = "#B45309",
                description = "The algorithm behind remembering: FSRS and SM-2 schedulers, prerequisite graphs, calendars and multi-platform flashcards.",
                lessons = listOf("les_tf", "les_rc", "les_nb", "les_ar", "les_pm", "les_en"),
                quizIds = listOf("qz_sr1", "qz_sr2"),
                published = true,
                updatedAt = now - 8 * dayMs,
                enrolled = listOf(s1)
            ),
            Course(
                id = "crs_voice",
                title = "Voice Tutors & Speaking Practice",
                subject = "Voice Tutor",
                emoji = "🎙️",
                grad = "Ecosystem",
                teacherId = t2,
                teacherName = "Marcus Chen",
                color0 = "#38BDF8",
                color1 = "#0369A1",
                description = "Talk to learn: a 3D-avatar voice tutor, a fully-offline interview coach, and the 1000-hour English method at scale.",
                lessons = listOf("les_tt", "les_sl", "les_ec"),
                quizIds = listOf("qz_voice"),
                published = true,
                updatedAt = now - 11 * dayMs,
                enrolled = listOf(s3)
            ),
            Course(
                id = "crs_research",
                title = "Research Notebooks",
                subject = "Research Notebooks",
                emoji = "🔬",
                grad = "Ecosystem",
                teacherId = t2,
                teacherName = "Marcus Chen",
                color0 = "#A78BFA",
                color1 = "#6D28D9",
                description = "From topics, links and files to structured research notebooks — CrewAI agents, audio overviews and mindmaps.",
                lessons = listOf("les_dc"),
                quizIds = listOf("qz_research"),
                published = true,
                updatedAt = now - 14 * dayMs,
                enrolled = emptyList()
            ),
            Course(
                id = "crs_bench",
                title = "Brain & Benchmarks — Correction Case",
                subject = "Brain/Benchmark",
                emoji = "🧠",
                grad = "Ecosystem",
                teacherId = t2,
                teacherName = "Marcus Chen",
                color0 = "#F472B6",
                color1 = "#BE185D",
                description = "A registry correction story: what the pasted list claimed, what the repo actually is, and why verification matters.",
                lessons = listOf("les_cx"),
                quizIds = emptyList(),
                published = true,
                updatedAt = now - 17 * dayMs,
                enrolled = emptyList()
            )
        )

        val lessons = listOf(
            // Document AI (5)
            Lesson(
                id = "les_ot", courseId = "crs_docai", order = 1,
                title = "OpenTutor — Block-Based Adaptive Workspace", durationMin = 12,
                repo = "zijinz456/OpenTutor", status = "VERIFIED", license = "MIT", kind = "Web Full-stack",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "The first block-based adaptive learning workspace that runs locally. Drop in a PDF and get an AI tutor that adapts to how you learn: notes, quizzes and flashcards generated from your material, composed as blocks in one workspace."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Upload study material → adaptive workspace", "Notes, quizzes and flashcards from your documents", "Local-first: the whole stack runs on your machine", "Python 3.11+ backend, Next.js 16 frontend, SQLite storage")),
                    LessonBlock(kind = "code", label = "Run it", body = "git clone https://github.com/zijinz456/OpenTutor.git && cd OpenTutor\ncp .env.example .env\ndocker compose up -d --build"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Core workspace reference", body = "The closest existing implementation of the core AGNI loop: material in, adaptive learning surface out. Its block model maps directly onto AGNI’s composable blocks."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "OpenTutor’s quick start needs how many commands?", options = listOf("3 — clone, copy .env, docker compose up", "1 — npm start", "5 with manual database setup", "None — it is hosted SaaS"), answer = 0, why = "The README’s own quick start: git clone, cp .env.example .env, then docker compose up -d --build.")
                )
            ),
            Lesson(
                id = "les_on", courseId = "crs_docai", order = 2,
                title = "Open Notebook — NotebookLM Alternative", durationMin = 14,
                repo = "lfnovo/open-notebook", status = "VERIFIED", license = "MIT", kind = "Docker",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A privacy-focused, open-source NotebookLM alternative. Bring your own sources, chat with citations, and run transformations that turn what you read into study artefacts — all self-hosted via Docker Compose."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Citation-grounded chat over your sources", "Transformation pipeline for notes and highlights", "Docker Compose deployment with persistent volumes", "Full developer docs: architecture, playbooks, release process")),
                    LessonBlock(kind = "code", label = "Run it", body = "# download docker-compose.yml from the repo, then:\ndocker compose up -d\n# open http://localhost:8502 and connect an AI provider under Models"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Document intelligence reference", body = "The citation pattern AGNI follows for document QA, plus the transformation pipeline AGNI uses to turn one source into many study artefacts."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "After docker compose up, Open Notebook’s UI appears at…", options = listOf("http://localhost:8502", "http://localhost:3000", "http://localhost:8080", "http://localhost:5000"), answer = 0, why = "The README’s step 3: wait ~30 seconds, then open port 8502 (Streamlit UI).")
                )
            ),
            Lesson(
                id = "les_nn", courseId = "crs_docai", order = 3,
                title = "nano-NotebookLM — Self-Hosted Study Assistant", durationMin = 13,
                repo = "arthuryangx/nano-notebooklm", status = "VERIFIED (casing fix)", license = "Apache-2.0", kind = "Web Python",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A single-server study assistant: upload a course, chat with page-level citations, build structured LaTeX notes, drill a self-evolving question bank, and edit a knowledge graph of what you learned. Not affiliated with Google."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Grounded chat with page-level citations", "Structured LaTeX note generation", "Self-evolving exam question bank", "Editable knowledge graph over course material", "Python 3.10+ single server")),
                    LessonBlock(kind = "code", label = "Run it", body = "pip install -r requirements.txt\npython api/server.py\n# open http://localhost:8000 — configure LLM providers in Settings"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Lightweight document AI", body = "The light end of AGNI’s document AI. Its question-bank and knowledge-graph modules are the two AGNI blocks with the fewest good open references."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "nano-NotebookLM starts with…", options = listOf("python api/server.py → localhost:8000", "npm run dev", "docker compose only", "flask run"), answer = 0, why = "A Python server: python api/server.py, serving the app on port 8000.")
                )
            ),
            Lesson(
                id = "les_ps", courseId = "crs_docai", order = 4,
                title = "PaperSense — Local RAG for Science", durationMin = 11,
                repo = "Aravind-Sathesh/PaperSense", status = "CORRECTED", license = "MIT", kind = "Web Python",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A local-first retrieval-augmented chat over scientific papers. Requires Docker and Ollama installed and running; everything stays on your machine. Registry note: the pasted repo ryanccj/paper-sense did not exist — this is the verified one."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("RAG chat over scientific PDFs", "Local-first: Docker + Ollama, no cloud keys", "MIT licensed, clean Python codebase")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Prereqs: Docker Desktop + Ollama installed and running\ngit clone https://github.com/Aravind-Sathesh/PaperSense.git\ncd PaperSense\n# then follow README \"Setup & Run\""),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Paper-chat block reference", body = "The local-first RAG pattern AGNI follows for on-device document QA — no cloud round-trip for reading your own papers."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "PaperSense requires which two local services?", options = listOf("Docker and Ollama", "Redis and Postgres", "Firebase and Vertex AI", "None — pure SaaS"), answer = 0, why = "The README lists Docker Desktop and Ollama as prerequisites before setup.")
                )
            ),
            Lesson(
                id = "les_qz", courseId = "crs_docai", order = 5,
                title = "Quizzer AI — Gamified Coding Quizzes", durationMin = 12,
                repo = "qtremors/quizzer-ai", status = "VERIFIED, DESCRIPTION CORRECTED", license = "TREMORS Source License", kind = "Web Python",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "Master coding interactively: Django-served coding quizzes generated and graded by Google Gemini, with XP, streaks and explanations for every answer. Careful: this is a coding-quiz app — the PDF-course tool on PyPI named quizzer-ai (suncloudsmoon) is a different project."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Gemini-generated coding quizzes with worked explanations", "XP and streak gamification loop", "Django app managed through uv", "Needs GEMINI_API_KEY in .env")),
                    LessonBlock(kind = "code", label = "Run it", body = "cd qtrmrs\nuv sync\nuv run python manage.py migrate\nuv run python manage.py runserver"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Gamification reference — inspiration only", body = "The XP/streak mechanics are the pattern AGNI applies to its own quiz block. The custom TREMORS Source License means inspiration only, no code reuse."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Quizzer AI (qtremors) runs via…", options = listOf("uv sync then uv run python manage.py runserver", "pip install quizzer-ai", "docker compose up", "npm start"), answer = 0, why = "Per its README: cd qtrmrs, uv sync, then manage.py migrate + runserver through uv.")
                )
            ),

            // On-Device & Hybrid AI (4)
            Lesson(
                id = "les_wl", courseId = "crs_ondevice", order = 1,
                title = "WebLLM — In-Browser Inference Engine", durationMin = 13,
                repo = "mlc-ai/web-llm", status = "VERIFIED", license = "Apache-2.0", kind = "Library",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "High-performance LLM inference directly in the browser, hardware-accelerated with WebGPU. Everything runs client-side with no server support, and the API is fully OpenAI-compatible: streaming, JSON mode, function calling."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("WebGPU-accelerated in-browser inference", "Fully OpenAI-compatible API surface", "Streaming, JSON mode, function calling", "Model integrity verification support", "A library, not an app — npm install @mlc-ai/web-llm")),
                    LessonBlock(kind = "code", label = "Run it", body = "npm install @mlc-ai/web-llm\n\n// then in your app:\nimport * as webllm from \"@mlc-ai/web-llm\""),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "On-device escape hatch", body = "AGNI’s fallback engine when Chrome’s built-in Prompt API is not available. Apache-2.0, so it can be adapted directly with attribution."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "WebLLM provides…", options = listOf("an OpenAI-compatible API for in-browser WebGPU inference", "a hosted LLM subscription service", "a Kotlin mobile app", "an Anki add-on"), answer = 0, why = "Its README: fully compatible with the OpenAI API, running on open models locally via WebGPU.")
                )
            ),
            Lesson(
                id = "les_gn", courseId = "crs_ondevice", order = 2,
                title = "Gemini Nano in Chrome — Prompt API", durationMin = 12,
                repo = "Ar9av/gemini-nano-chrome", status = "VERIFIED", license = "MIT", kind = "Tool / Web",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "Chrome ships a small local language model — Gemini Nano — exposed through the Prompt API (LanguageModel). No API key, no server, no external network calls once the model is downloaded. This repo automates enabling it end to end."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Scripts that enable and verify the Prompt API flags", "OpenAI-compatible local API server", "Chat UI over the on-device model", "First run spends a few minutes downloading the model")),
                    LessonBlock(kind = "code", label = "Run it", body = "git clone https://github.com/Ar9av/gemini-nano-chrome.git\ncd gemini-nano-chrome\nnpm start"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "On-device setup reference", body = "The same model and API surface that AGNI’s hybrid mode drives underneath — the fastest path to a keyless, offline tutor."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Chrome’s Prompt API exposes Gemini Nano…", options = listOf("with no API key and no network calls once downloaded", "via a paid OpenAI key", "only on Linux", "through a cloud relay"), answer = 0, why = "Everything runs on the user’s machine — no key, no server, no external calls after download.")
                )
            ),
            Lesson(
                id = "les_np", courseId = "crs_ondevice", order = 3,
                title = "Nano Prompt UI — Side-Panel Chat", durationMin = 10,
                repo = "theodedra/nano-prompt-ui", status = "REPLACED", license = "No license file", kind = "Chrome Extension",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A privacy-first Chrome side-panel chat running entirely on-device: read an article on the left while the AI works on the right, with persistent sessions. Registry note: replaced the unfindable herryupmay/Dobby. The repo has NO license file — reference only."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Side-panel chat over the on-device Prompt API", "True multitasking: page left, AI right", "Persistent sessions across navigation", "Zero network calls")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Load unpacked in chrome://extensions\n# Enable the Prompt API flags (see repo README)"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "UX reference — inspiration only", body = "The tutor-in-a-side-panel concept for AGNI. Unlicensed means all-rights-reserved: no code reuse, no redistribution."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Nano Prompt UI is a…", options = listOf("Chrome side-panel extension running fully on-device", "web dashboard", "command-line tool", "Android app"), answer = 0, why = "A Chrome extension whose side panel runs the built-in Gemini Nano locally.")
                )
            ),
            Lesson(
                id = "les_bl", courseId = "crs_ondevice", order = 4,
                title = "Browser LLM — WebGPU Chat Demo", durationMin = 11,
                repo = "andreinwald/browser-llm", status = "CORRECTED", license = "No license file", kind = "Web Demo",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A working ChatGPT-style demo that runs a local model entirely in the browser via WebGPU. No API key, no network requests, model cached in CacheStorage — and hosted on GitHub Pages so you can inspect exactly what runs. Registry note: replaced the unfindable jefreesujit/browser-llm."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Local LLM via WebGPU — default Llama-3.2-1B", "No OPENAI_API_KEY, no network calls", "Model cached in CacheStorage (asks first)", "Hosted demo on GitHub Pages", "WebGPU works in Chrome, Safari, Firefox, iOS 26, Android")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Open the hosted demo (link in repo README)\n# or serve the static site locally"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Cross-browser proof", body = "Proof the on-device promise works beyond Chrome’s Prompt API. Unlicensed — reference only."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Browser LLM’s default model is…", options = listOf("Llama-3.2-1B, cached in CacheStorage", "GPT-4", "Gemini Pro", "Claude 3"), answer = 0, why = "The README states the default model is Llama-3.2-1B, cached in the browser via CacheStorage.")
                )
            ),

            // Spaced Repetition Science (6)
            Lesson(
                id = "les_tf", courseId = "crs_sr", order = 1,
                title = "ts-fsrs — The Reference Scheduler", durationMin = 14,
                repo = "open-spaced-repetition/ts-fsrs", status = "VERIFIED", license = "MIT", kind = "Library",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "The reference scheduler for the FSRS algorithm family in TypeScript, published as ES/CJS/UMD packages. v6 supports FSRS-6 and FSRS-7 and requires Node.js 24+. This is the engine AGNI itself uses behind every card."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Reference FSRS implementation in TypeScript", "ES / CJS / UMD builds", "FSRS-6 and FSRS-7 support", "Async DefaultScheduler API: newCard, review, schedule", "Library only — no UI ships with it")),
                    LessonBlock(kind = "code", label = "Run it", body = "npm install ts-fsrs\n\nimport { DefaultScheduler, Rating } from \"ts-fsrs\"\nconst scheduler = await DefaultScheduler()\nconst card = scheduler.newCard({ now })"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Already in production at AGNI", body = "The scheduler behind every AGNI card. Runs fully offline, MIT licensed, correct usage verified in the audit."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "ts-fsrs v6 requires at least…", options = listOf("Node.js 24", "Node.js 14", "Python 3.10", "Deno only"), answer = 0, why = "Per the README: ts-fsrs v6 and the binding package require Node.js >= 24.0.0.")
                )
            ),
            Lesson(
                id = "les_rc", courseId = "crs_sr", order = 2,
                title = "Recall — Spaced Repetition Calendar", durationMin = 12,
                repo = "garuda8887/recall", status = "LOW-CONFIDENCE (PWA verified)", license = "MIT", kind = "Web",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "Self-hosted spaced repetition in a month-view calendar: SM-2 scheduling at intervals of +1, +3, +7, +14, +30 days with ease-factor adaptation. Verification: the README documents PWA installability (offline, home-screen icon); the original extension claim could NOT be verified and stays unverified."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("SM-2 scheduling with ease-factor adaptation", "Month-view calendar over your whole study horizon", "Review modal: flip with Space, rate 1–5, TTS on every face", "Hardest-first sorting by historical average score", "PWA: installable, offline, home-screen icon", "Docker Compose deployment with persistent volume")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Docker (easiest path):\ndocker compose up\n# npm path also documented in the README"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Scheduling visibility reference", body = "Seeing the whole review horizon at a glance is the UX AGNI adopts for its planner block."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Which Recall claim is still UNVERIFIED?", options = listOf("A Chrome extension exists", "PWA installability", "SM-2 scheduling", "Month-view calendar"), answer = 0, why = "The README verifies the PWA; no Chrome extension appears anywhere in it, so that original claim stays unverified.")
                )
            ),
            Lesson(
                id = "les_nb", courseId = "crs_sr", order = 3,
                title = "Nibomo — Flashcards Everywhere", durationMin = 13,
                repo = "kirill-markin/flashcards-open-source-app", status = "VERIFIED", license = "MIT", kind = "Web + Mobile",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "AI-powered, open-source flashcards for iPhone (iOS 18+), iPad, Mac (Catalyst), Apple Watch (watchOS 26+), Android 11–17 and the web — one monorepo, FSRS-6 scheduling, sync across everything, and an MCP server besides."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("FSRS-6 spaced repetition", "AI card creation and improvement", "Every major platform incl. Apple Watch + widgets", "MCP server; AWS CDK for self-hosting")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Monorepo — see README for app targets\n# Self-host infrastructure via AWS CDK"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Multi-platform ceiling", body = "Proof one FSRS deck can serve web + mobile + watch from one codebase — the ceiling AGNI’s card block aims for."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Nibomo schedules reviews with…", options = listOf("FSRS-6", "SM-2 only", "Leitner boxes", "fixed daily batches"), answer = 0, why = "The README names FSRS-6 as the scheduling algorithm across all platforms.")
                )
            ),
            Lesson(
                id = "les_ar", courseId = "crs_sr", order = 4,
                title = "Armin — Prerequisite Graphs", durationMin = 12,
                repo = "andy-spike/armin", status = "VERIFIED", license = "MIT", kind = "Web",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A spaced-repetition app where cards form a prerequisite graph: a card stays locked until everything it depends on is learned — and stays available even if you later forget a prerequisite, because FSRS keeps scheduling that prerequisite for practice. In beta, with Anki import, equations and AI assistants."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Prerequisite graph over cards — locked until deps learned", "FSRS scheduling per card", "Anki import, equation support, AI assistants", "Vite+ CLI pins Node and pnpm; Convex backend")),
                    LessonBlock(kind = "code", label = "Run it", body = "curl -fsSL https://vite.plus | bash\npnpm install --frozen-lockfile\npnpm dev:setup  # local Convex deployment, push, seed"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Dependency-aware learning model", body = "What to unlock next, and what to resurface when a foundation decays — the model AGNI uses for its knowledge-graph block."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "In Armin, if you forget a prerequisite later, the dependent card…", options = listOf("stays available — FSRS keeps resurfacing the prerequisite", "locks forever", "deletes itself", "emails the teacher"), answer = 0, why = "The README: once unlocked it stays available; FSRS keeps scheduling the prerequisite for practice.")
                )
            ),
            Lesson(
                id = "les_pm", courseId = "crs_sr", order = 5,
                title = "Polymath — A Shelved Idea (Caution Case)", durationMin = 8,
                repo = "aoneahsan/Polymath", status = "SHELVED / UNVERIFIED", license = "—", kind = "Idea (not built)",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A gamified learning-loop idea — on the shelf since Oct 21 2026, per the author’s own site. Never released, no build ever took sign-ups, and the repository is not publicly cloneable (verified: clone fails). This page exists for honesty, not for demoing."),
                    LessonBlock(kind = "list", label = "Registry record", style = "ul", items = listOf("Concept: gamified, no-backend, private learning loop", "No public repository — clone attempt failed", "No build, no sign-ups, ever", "Author site marks it shelved since Oct 21 2026")),
                    LessonBlock(kind = "code", label = "Run it", body = "# None — there is no build to run."),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Zero fit as software", body = "Kept in the registry strictly as a caution record: ideas without builds must never be demoed as apps."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "The correct way to present Polymath in a demo is…", options = listOf("as a caution record — never as a working app", "as a working prototype", "as an AGNI module", "skip mentioning it entirely"), answer = 0, why = "The author’s own site says it is shelved; presenting it as working would be dishonest.")
                )
            ),
            Lesson(
                id = "les_en", courseId = "crs_sr", order = 6,
                title = "Engram — Learning System for the Human", durationMin = 15,
                repo = "nagisanzenin/engram", status = "CORRECTED", license = "MIT", kind = "Plugin",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "Born as a Claude Code plugin; the same engine now runs on nine agentic platforms. Engram points the other way from agent-memory tools: it is a learning system for the human. Your agent becomes a tutor that makes you do the thinking, a blind examiner that checks you, and a scheduler that brings each idea back right before your brain drops it."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Learning system for the human, not memory for the agent", "Tutor / blind-examiner / scheduler roles over your agent", "Curricula with free-recall verification", "FSRS-4.5 scheduling", "Nine platforms; OpenCode 2.0 adapters in one package")),
                    LessonBlock(kind = "code", label = "Run it", body = "claude plugin marketplace add nagisanzenin/engram\nclaude plugin install engram@engram"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Philosophical anchor of the tutor block", body = "AI should force recall, not replace it. The blind-examiner pattern is what AGNI’s quiz generation imitates."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Engram differs from agent-memory MCPs because it…", options = listOf("improves the human’s memory, not the agent’s", "stores chat context", "caches embeddings", "speeds up inference"), answer = 0, why = "The README’s own clarification: memory tools make the agent smarter; Engram makes YOU smarter, measurably.")
                )
            ),

            // Voice Tutors (3)
            Lesson(
                id = "les_tt", courseId = "crs_voice", order = 1,
                title = "ThirtyTutors — Voice Tutor With a Face", durationMin = 14,
                repo = "wiss84/langulearn", status = "CORRECTED (renamed)", license = "Custom notice", kind = "Desktop / Local Web",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A real-time voice conversation partner: hold a key, speak, and a 3D avatar answers out loud — in your target language, correcting mistakes, remembering what you covered, and reacting with facial expressions. Self-hosted with your own free Gemini API key; conversations go only to Google’s Gemini Live API. Formerly named LanguLearn."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Gemini Live API: audio in, audio out, real-time", "3D avatar with lip-sync and facial expressions", "Multiple profiles and languages, several conversations at once", "Every turn saved, summarized, and fed back in later", "No backend, no account, no analytics, no middleman")),
                    LessonBlock(kind = "code", label = "Run it", body = "pip install -e \".[dev]\"\nthirtytutors setup   # one-time: deps + assets + shortcut\nthirtytutors         # or: uvicorn thirtytutors.main:app --reload --port 8000"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Voice-tutor north star", body = "The hold-to-talk → reply → remember loop is exactly the interaction AGNI’s speaking block targets."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "The repo wiss84/langulearn is now published as…", options = listOf("ThirtyTutors", "LanguLearn Pro", "Gemini Tutor", "PolyglotAI"), answer = 0, why = "Verified in the README: the project renamed itself to ThirtyTutors.")
                )
            ),
            Lesson(
                id = "les_sl", courseId = "crs_voice", order = 2,
                title = "SpeakLoop — Offline Interview Coach", durationMin = 12,
                repo = "ehsankolivand/speakloop", status = "VERIFIED", license = "MIT", kind = "CLI",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A command-line speaking-practice tool for non-native-English engineers preparing for senior interviews. Listen to a natively-spoken question and an ideal answer, then attempt your own under time pressure using the 4/3/2 method — the same answer in 4, then 3, then 2 minutes. After each session it writes a Markdown report: fluency metrics, grammar patterns, and the single next thing to fix."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("4/3/2 fluency method under time pressure", "Fully local: Whisper + MLX + Kokoro on Apple Silicon", "Per-session Markdown report with fluency metrics", "uv-managed environment (uv sync, uv run)", "CLI, not a web app — runs in your terminal")),
                    LessonBlock(kind = "code", label = "Run it", body = "brew install uv   # or: curl -LsSf https://astral.sh/uv/install.sh | sh\nuv sync\nuv run speakloop"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Deliberate-practice model", body = "Measurable, report-generating practice loops rather than free-form chat — the model for AGNI’s speaking block."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "SpeakLoop’s 4/3/2 method means…", options = listOf("same answer in 4, then 3, then 2 minutes", "4 words, 3 sentences, 2 paragraphs", "study 4h, rest 3h, review 2h", "teams of 4, 3, 2 people"), answer = 0, why = "The README defines it exactly so: the same answer delivered in shrinking time boxes to build fluency.")
                )
            ),
            Lesson(
                id = "les_ec", courseId = "crs_voice", order = 3,
                title = "Enjoy — Everyone Can Use English", durationMin = 12,
                repo = "ZuodaoTech/everyone-can-use-english", status = "REPLACED", license = "GPL-3.0", kind = "Web + Desktop",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "The Enjoy app from the Everyone Can Use English project: an AI-powered English-learning assistant across web and desktop, built around the 1000-hour method. A new web version is live at enjoy.bot. Registry note: replaced the unfindable chippeddog/english.now. GPL-3.0 — derivatives must stay GPL."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("AI English tutoring across web + desktop", "1000-hours learning method materials included", "Web version live at enjoy.bot", "Book, portal and app components in one repo")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Web version: https://enjoy.bot\n# Repo build per README (yarn workspace)"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Scale reference — links out, never forks", body = "How a method (1000 hours) becomes product. GPL-3.0 vs AGNI’s Apache-2.0: AGNI links out, never folds the code in."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "Because Enjoy is GPL-3.0, AGNI (Apache-2.0) must…", options = listOf("link out only — never incorporate the code", "fork it immediately", "relicense it to MIT", "ignore its license"), answer = 0, why = "GPL is copyleft: derivatives must stay GPL, so an Apache-2.0 project links out instead.")
                )
            ),

            // Research Notebooks (1)
            Lesson(
                id = "les_dc", courseId = "crs_research", order = 1,
                title = "DecipherIt — AI Research Notebooks", durationMin = 13,
                repo = "mtwn105/decipher-research-agent", status = "VERIFIED, RECATEGORIZED", license = "MIT", kind = "Web Full-stack",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "Feed it topics, links or files and get structured research notebooks, with CrewAI agents doing the digging, audio overviews and mindmaps on top. Live demo at decipheit.xyz. Registry note: recategorized — this is research notebooks, not the voice-plus-flashcards pairing originally claimed."),
                    LessonBlock(kind = "list", label = "Key features", style = "ul", items = listOf("Notebooks generated from topics / links / files", "CrewAI multi-agent research pipeline", "Audio overviews and mindmaps", "Bright Data MCP for real-time web access", "Gemini via OpenRouter; OpenAI embeddings")),
                    LessonBlock(kind = "code", label = "Run it", body = "# uv package manager + API keys required\n# see README Installation section"),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "Research-notebook block reference", body = "The agent-pipeline-over-sources pattern is how AGNI builds its long-form study guides."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "DecipherIt’s research pipeline is powered by…", options = listOf("CrewAI multi-agent crews", "a single GPT call", "human researchers", "Kotlin services"), answer = 0, why = "Per the README: CrewAI agents, with Gemini (OpenRouter) for generation and OpenAI embeddings for search.")
                )
            ),

            // Brain & Benchmarks (1)
            Lesson(
                id = "les_cx", courseId = "crs_bench", order = 1,
                title = "CortexLab — The Correction Case", durationMin = 10,
                repo = "siddhant-rajhans/cortexlab", status = "CORRECTED / DOES NOT FIT", license = "CC BY-NC 4.0", kind = "Benchmark",
                blocks = listOf(
                    LessonBlock(kind = "text", label = "What it is", body = "A neuroscience benchmarking toolkit: enhanced multimodal fMRI brain encoding built on Meta’s TRIBE v2. The pasted registry claimed SKD151105/CortexLab was a PDF-to-flashcards tutor — that repo does not exist as described, and this real one is a brain-alignment benchmark. Do not use it as a PDF tutor."),
                    LessonBlock(kind = "list", label = "Registry record", style = "ul", items = listOf("Real repo: brain-encoding benchmark on TRIBE v2 fMRI data", "Pasted repo: SKD151105/CortexLab — does not exist as described", "License CC BY-NC 4.0 — non-commercial, no code reuse", "If you want PDF-to-course generation, look at a quizzer instead")),
                    LessonBlock(kind = "code", label = "Run it", body = "# Research benchmark — see repo README for experiment entry points."),
                    LessonBlock(kind = "example", label = "AGNI fit", title = "No fit — kept as a correction record", body = "The lesson of this entry: verify the repo, the license and the README before believing any pasted list."),
                    LessonBlock(kind = "exploration", label = "Check your understanding", prompt = "What is CortexLab, actually?", options = listOf("An fMRI brain-encoding benchmark on TRIBE v2", "A PDF-to-flashcards tutor", "A spaced-repetition app", "A voice tutor"), answer = 0, why = "Verified from the repo’s own README: a multimodal fMRI brain encoding toolkit built on Meta’s TRIBE v2.")
                )
            )
        )

        val quizzes = listOf(
            Quiz(
                id = "qz_docai", courseId = "crs_docai", title = "Document AI Checkpoint", passScore = 70,
                questions = listOf(
                    QuizQuestion("Which project needs exactly 3 commands to start (clone, .env, compose)?", listOf("OpenTutor", "Open Notebook", "nano-NotebookLM", "PaperSense"), 0, "OpenTutor’s quick start: git clone, cp .env.example .env, docker compose up -d --build."),
                    QuizQuestion("Open Notebook’s UI is served at…", listOf("localhost:8502", "localhost:3000", "localhost:8000", "localhost:5173"), 0, "After docker compose up, open http://localhost:8502 (Streamlit)."),
                    QuizQuestion("nano-NotebookLM starts with…", listOf("python api/server.py", "npm run dev", "manage.py runserver", "flask run"), 0, "A Python server on port 8000."),
                    QuizQuestion("PaperSense requires which local services?", listOf("Docker and Ollama", "Firebase and Vertex", "Redis and Postgres", "none"), 0, "README prerequisites: Docker Desktop + Ollama."),
                    QuizQuestion("Quizzer AI (qtremors) is for…", listOf("gamified coding quizzes via Gemini", "PDF course generation", "flashcards", "whiteboarding"), 0, "Coding quizzes; the PyPI quizzer-ai is the separate PDF tool.")
                )
            ),
            Quiz(
                id = "qz_ondevice", courseId = "crs_ondevice", title = "On-Device AI Checkpoint", passScore = 70,
                questions = listOf(
                    QuizQuestion("WebLLM accelerates inference with…", listOf("WebGPU", "CUDA", "a cloud TPU", "the CPU only"), 0, "WebGPU hardware acceleration, fully in-browser."),
                    QuizQuestion("Chrome’s Prompt API needs…", listOf("no API key, no server after model download", "an OpenAI key", "a Google Cloud project", "a paid subscription"), 0, "Everything runs on the user’s machine."),
                    QuizQuestion("Nano Prompt UI runs as a…", listOf("Chrome side-panel extension", "desktop app", "CLI", "SaaS dashboard"), 0, "A side panel over the built-in Gemini Nano."),
                    QuizQuestion("Browser LLM’s default model is…", listOf("Llama-3.2-1B", "GPT-4", "Gemini Ultra", "Mistral 7B"), 0, "Cached in CacheStorage, per its README.")
                )
            ),
            Quiz(
                id = "qz_sr1", courseId = "crs_sr", title = "Spaced Repetition Fundamentals", passScore = 70,
                questions = listOf(
                    QuizQuestion("ts-fsrs v6 supports which algorithm versions?", listOf("FSRS-6 and FSRS-7", "SM-2 and SM-8", "Leitner only", "SuperMemo-17"), 0, "v6 targets FSRS-6/7 and needs Node >= 24."),
                    QuizQuestion("Recall schedules with…", listOf("SM-2 with ease-factor adaptation", "plain Leitner boxes", "fixed 7-day loops", "random intervals"), 0, "SM-2 at +1/+3/+7/+14/+30 day intervals."),
                    QuizQuestion("Which Recall claim remains unverified?", listOf("A Chrome extension exists", "PWA installability", "month-view calendar", "TTS on card faces"), 0, "README verifies the PWA; no extension appears."),
                    QuizQuestion("Nibomo covers which platforms from one monorepo?", listOf("iOS, iPadOS, macOS, watchOS, Android, web", "Windows only", "Linux only", "ChromeOS only"), 0, "All major platforms including Apple Watch.")
                )
            ),
            Quiz(
                id = "qz_sr2", courseId = "crs_sr", title = "Prerequisites & Caution Cases", passScore = 70,
                questions = listOf(
                    QuizQuestion("In Armin, a card unlocks when…", listOf("everything it depends on is learned", "the teacher approves", "24 hours pass", "you pay XP"), 0, "The prerequisite graph gates unlocking; FSRS then keeps foundations alive."),
                    QuizQuestion("Polymath should be demoed as…", listOf("never — it is shelved with no build", "a working prototype", "an AGNI feature", "a beta app"), 0, "Author’s own site: on the shelf since Oct 21 2026."),
                    QuizQuestion("Engram’s core idea is…", listOf("a learning system for the human, not agent memory", "faster inference", "context caching", "prompt caching"), 0, "It points the other way from agent-memory MCPs.")
                )
            ),
            Quiz(
                id = "qz_voice", courseId = "crs_voice", title = "Voice Tutor Checkpoint", passScore = 70,
                questions = listOf(
                    QuizQuestion("wiss84/langulearn is published today as…", listOf("ThirtyTutors", "LanguLearn", "Gemini Voices", "SpeakNow"), 0, "Renamed — verified in the README."),
                    QuizQuestion("SpeakLoop’s 4/3/2 method is…", listOf("same answer in 4, then 3, then 2 minutes", "4 courses, 3 levels, 2 languages", "4 tries, 3 hints, 2 answers", "none"), 0, "Time-pressure fluency practice, fully offline on Apple Silicon."),
                    QuizQuestion("Enjoy’s license forces AGNI to…", listOf("link out only (GPL-3.0 vs Apache-2.0)", "fork the repo", "relicense to MIT", "remove attribution"), 0, "Copyleft: derivatives must stay GPL.")
                )
            ),
            Quiz(
                id = "qz_research", courseId = "crs_research", title = "Research Notebooks Checkpoint", passScore = 70,
                questions = listOf(
                    QuizQuestion("DecipherIt builds notebooks from…", listOf("topics, links and files", "voice memos only", "PDFs only", "spreadsheets"), 0, "Three input kinds, dug into by CrewAI agents."),
                    QuizQuestion("CortexLab is actually…", listOf("an fMRI brain-encoding benchmark on TRIBE v2", "a PDF tutor", "a flashcard app", "a voice CLI"), 0, "The correction case: never trust a pasted list unverified.")
                )
            )
        )

        val progress = listOf(
            CourseProgress("prg_1", s1, "crs_docai", listOf("les_ot", "les_on", "les_nn"), mapOf("qz_docai" to 80), now - dayMs),
            CourseProgress("prg_2", s1, "crs_sr", listOf("les_tf"), emptyMap(), now - 2 * dayMs),
            CourseProgress("prg_3", s2, "crs_docai", listOf("les_ot"), mapOf("qz_docai" to 100), now - 3 * dayMs),
            CourseProgress("prg_4", s3, "crs_ondevice", emptyList(), emptyMap(), now - 4 * dayMs),
            CourseProgress("prg_5", s3, "crs_voice", listOf("les_tt"), emptyMap(), now - 4 * dayMs)
        )

        val conversations = listOf(
            Conversation("cv_t1s1", listOf(t1, s1), "Priya Sharma & Ada Okafor", "dm", now - hrMs),
            Conversation("cv_t1s2", listOf(t1, s2), "Priya Sharma & Liang Wei", "dm", now - 2 * hrMs),
            Conversation("cv_t2s1", listOf(t2, s1), "Marcus Chen & Ada Okafor", "dm", now - 2 * dayMs),
            Conversation("cv_docai", listOf(t1, s1, s2), "Document AI — Class Chat", "group", now - hrMs / 2),
            Conversation("cv_ondev", listOf(t2, s1, s3), "On-Device AI — Class Chat", "group", now - dayMs)
        )

        val messages = listOf(
            ChatMessage("msg_1", "cv_docai", t1, "Welcome to Document AI! This week: OpenTutor’s block model — think about how a PDF becomes notes + quizzes + flashcards.", now - 2 * dayMs, "synced", listOf(t1, s1, s2)),
            ChatMessage("msg_2", "cv_docai", s1, "I got OpenTutor running with the 3-command quick start. The docker compose build took a while but it just works after.", now - 2 * dayMs + 600_000L, "synced", listOf(t1, s1, s2)),
            ChatMessage("msg_3", "cv_docai", s2, "Quick check — Open Notebook and nano-NotebookLM both cite sources, right? What’s the actual difference?", now - dayMs + hrMs, "synced", listOf(t1, s1, s2)),
            ChatMessage("msg_4", "cv_docai", t1, "Good question Liang — Open Notebook is a full Docker-stack research notebook (port 8502), nano-NotebookLM is a lighter single Python server (port 8000). Scale vs simplicity.", now - dayMs + 5400_000L, "synced", listOf(t1, s1)),
            ChatMessage("msg_5", "cv_t1s1", s1, "Ms. Sharma, I scored 4/5 on the Document AI checkpoint — the PaperSense prereqs question tricked me!", now - 2 * hrMs, "synced", listOf(t1, s1)),
            ChatMessage("msg_6", "cv_t1s1", t1, "Nice work Ada! Remember the pair: Docker Desktop + Ollama. Then try the Spaced Repetition course — ts-fsrs is the engine we actually ship.", now - 7_000_000L, "synced", listOf(t1, s1)),
            ChatMessage("msg_7", "cv_ondev", t2, "Reminder: bring Chrome canary to Thursday’s session — we are enabling the Prompt API flags for Gemini Nano together.", now - dayMs, "synced", listOf(t2, s1)),
            ChatMessage("msg_8", "cv_t2s1", s1, "Will do! Is it true the model downloads once and then never needs the network?", now - dayMs + 1_800_000L, "synced", listOf(t2, s1))
        )

        val assignments = listOf(
            Assignment("asg_1", "crs_docai", t1, "Run one Document AI project", now + 2 * dayMs, "Pick OpenTutor, Open Notebook or nano-NotebookLM. Follow its README run command exactly, write down the first screen you see and the port it serves on, and note one thing the README warned you about.", 10, true, now - 3 * dayMs),
            Assignment("asg_2", "crs_ondevice", t2, "WebGPU capability report", now + 4 * dayMs, "Visit a WebGPU report page in your browser. List which of your devices support WebGPU, and write 3–5 sentences on what that means for running Browser LLM’s Llama-3.2-1B demo locally.", 15, true, now - 3 * dayMs),
            Assignment("asg_3", "crs_voice", t2, "Interview-practice reflection", now + dayMs, "Read SpeakLoop’s 4/3/2 method description. Explain in 5–7 sentences why time-pressure repetition builds fluency, and what one metric from its Markdown reports you would track weekly.", 10, true, now - 3 * dayMs)
        )

        val submissions = listOf(
            Submission("sub_1", "asg_1", s1, "I ran OpenTutor. Three commands: clone, cp .env.example .env, docker compose up -d --build. First screen: the workspace setup asking for a PDF upload. README warned the build needs a few minutes and Docker must be running first.", "submitted", null, null, now - dayMs, now - dayMs),
            Submission("sub_2", "asg_3", s3, "The 4/3/2 method works because shrinking the time box forces automation: by the third pass you stop translating and start producing. I would track words-per-minute alongside the grammar-pattern count from the Markdown report.", "submitted", null, null, now - 2 * dayMs, now - 2 * dayMs)
        )

        val doubts = listOf(
            Doubt(
                id = "dbt_1", courseId = "crs_docai", authorId = s2,
                title = "Why does Open Notebook use port 8502?",
                body = "Every other web app I know uses 3000 or 8000. Is 8502 significant or arbitrary?",
                createdAt = now - 42 * hrMs, status = "answered", upvotes = listOf(s1, s3), views = 38,
                answers = listOf(
                    DoubtAnswer("ans_1", t1, "8502 is Streamlit’s default territory (8501 is the classic default; 8502 avoids clashing with a local 8501). Open Notebook’s UI is Streamlit-based, so it inherits that neighbourhood. nano-NotebookLM by contrast is a plain Python server on 8000. Ports are conventions, not laws — always read the README.", now - 40 * hrMs, true, listOf(s1, s2, s3)),
                    DoubtAnswer("ans_2", s1, "The way I remember it: the registry said \"read each README for its real start command — there is no single npm run dev\". Ports are exactly that.", now - 38 * hrMs, false, listOf(s2))
                )
            ),
            Doubt(
                id = "dbt_2", courseId = "crs_ondevice", authorId = s3,
                title = "Does the Prompt API work offline forever?",
                body = "Chrome downloads Gemini Nano once — but what happens on browser updates or a new device? Do I need the internet again?",
                createdAt = now - 20 * hrMs, status = "answered", upvotes = listOf(s1), views = 22,
                answers = listOf(
                    DoubtAnswer("ans_3", t2, "Good observation! The download is cached, so normal use is offline. But a major browser update or a new device means re-downloading the model — so \"offline after first download\" is the precise claim, not \"offline forever\". This is why the registry says \"no network calls once the model is downloaded\".", now - 18 * hrMs, true, listOf(s3, s1))
                )
            ),
            Doubt(
                id = "dbt_3", courseId = "crs_sr", authorId = s1,
                title = "FSRS vs SM-2 — which projects use which?",
                body = "I keep mixing them up. Quick map of who uses FSRS and who uses SM-2?",
                createdAt = now - 6 * hrMs, status = "open", upvotes = emptyList(), views = 9,
                answers = emptyList()
            )
        )

        val liveClasses = listOf(
            LiveClass("lvc_1", "crs_docai", t1, "Live walkthrough: OpenTutor in 3 commands", now + hrMs, 40, "live-call", "We run the quick start together, upload a sample PDF, and map its block model onto AGNI’s composable blocks.", listOf(s1, s2), "scheduled", false, now - hrMs),
            LiveClass("lvc_2", "crs_ondevice", t2, "Prompt API lab — bring Chrome", now + 26 * hrMs, 45, "live-call", "Enable the Gemini Nano flags together, run the setup scripts, and test the OpenAI-compatible local server.", emptyList(), "scheduled", false, now - hrMs),
            LiveClass("lvc_3", "crs_voice", t2, "Voice tutor demo & 4/3/2 practice", now - 30 * hrMs, 40, "live-call", "ThirtyTutors avatar demo, then SpeakLoop’s method explained with time-boxed practice rounds.", listOf(s3), "ended", true, now - 30 * hrMs)
        )

        val notes = listOf(
            StudyNote("not_1", "crs_docai", "Document AI run-commands sheet", "worksheet", 2, 180, now - 4 * dayMs, "One page, five commands: OpenTutor (3-command compose), Open Notebook (compose → 8502), nano-NotebookLM (server.py → 8000), PaperSense (Docker + Ollama prereqs), Quizzer AI (uv sync → runserver). Fold it, keep it beside the keyboard."),
            StudyNote("not_2", "crs_sr", "FSRS vs SM-2 cheat-sheet", "summary", 1, 95, now - 2 * dayMs, "ts-fsrs (FSRS-6/7, Node 24+, MIT) powers Armin, Nibomo and AGNI itself. Recall uses SM-2 with ease factors at +1/+3/+7/+14/+30 days. Engram uses FSRS-4.5 inside agentic platforms. Rule of thumb: FSRS learns your memory; SM-2 follows fixed curves."),
            StudyNote("not_3", "crs_ondevice", "On-device decision tree", "diagram", 1, 240, now - 6 * dayMs, "Start: is Chrome’s Prompt API available? Yes → Gemini Nano route (keyless, offline after download). No → is WebGPU available? Yes → WebLLM / Browser LLM (Llama-3.2-1B, cached). No → fall back to the hybrid cloud path. Side-panel UX reference: Nano Prompt UI (unlicensed — inspiration only)."),
            StudyNote("not_4", "crs_voice", "Voice practice rubric", "summary", 3, 210, now - 5 * dayMs, "ThirtyTutors: hold-to-talk, avatar replies, every turn remembered — conversation practice. SpeakLoop: 4/3/2 time boxes with Markdown fluency reports — deliberate practice. Enjoy: the 1000-hour method at scale (GPL — link out only). Match the tool to the goal."),
            StudyNote("not_5", "crs_bench", "Registry verification checklist", "summary", 1, 60, now - 9 * dayMs, "Before believing any pasted list: 1) does the repo exist at that owner/name? 2) does the README match the claim? 3) what does the LICENSE actually say? 4) is there a build to run? CortexLab and Polymath are the two caution cases that motivated this checklist.")
        )

        val events = listOf(
            ActivityEvent("ev1", now - dayMs, "quiz", s1, "Ada Okafor scored 80% on Document AI Checkpoint"),
            ActivityEvent("ev2", now - 2 * dayMs, "lesson", s1, "Ada Okafor completed “nano-NotebookLM — Self-Hosted Study Assistant”"),
            ActivityEvent("ev3", now - 3 * dayMs, "join", s2, "Liang Wei enrolled in Document AI — Chat With Your Sources"),
            ActivityEvent("ev4", now - 4 * dayMs, "badge", s2, "Liang Wei earned the Quiz Ace badge 🎯")
        )

        val collabNotes = listOf(
            CollaborativeNote(
                id = "cn_1",
                lessonId = "les_ot",
                courseId = "crs_docai",
                authorId = s1,
                title = "Docker memory & first-run tip for OpenTutor",
                content = "Give Docker at least 4 GB RAM before running docker compose up -d --build. The initial image pull takes ~3 minutes, and once ready the workspace opens directly to the PDF upload dropzone.",
                upvotes = listOf(s2, s3, t1),
                highlighted = true,
                curatedBy = t1,
                curatorNote = "Clear, practical troubleshooting tip that saves classmates setup time.",
                createdAt = now - 36 * hrMs,
                updatedAt = now - 34 * hrMs
            ),
            CollaborativeNote(
                id = "cn_2",
                lessonId = "les_ot",
                courseId = "crs_docai",
                authorId = s2,
                title = "Block mapping to AGNI composable cards",
                content = "OpenTutor outputs structured study blocks (overview, key terms, check questions) which map 1-to-1 with AGNI EDU's LessonBlock kinds: text, list, code, and exploration.",
                upvotes = listOf(s1),
                highlighted = false,
                curatedBy = null,
                curatorNote = "",
                createdAt = now - 28 * hrMs,
                updatedAt = now - 28 * hrMs
            ),
            CollaborativeNote(
                id = "cn_3",
                lessonId = "les_on",
                courseId = "crs_docai",
                authorId = s2,
                title = "Why port 8502 instead of 8000",
                content = "Open Notebook runs a Streamlit frontend, which defaults near 8501/8502. Always check the repo README instead of assuming 3000 or 8000.",
                upvotes = listOf(s1, s3),
                highlighted = true,
                curatedBy = t1,
                curatorNote = "Great synthesis linking the Doubts Board explanation directly to this lesson.",
                createdAt = now - 22 * hrMs,
                updatedAt = now - 20 * hrMs
            ),
            CollaborativeNote(
                id = "cn_4",
                lessonId = "les_gn",
                courseId = "crs_ondevice",
                authorId = s3,
                title = "Offline-after-download caveat for Gemini Nano",
                content = "Chrome caches the model locally after the first download, so inference works offline. Keep in mind a major Chrome version bump or switching devices triggers a fresh model download.",
                upvotes = listOf(s1, t2),
                highlighted = true,
                curatedBy = t2,
                curatorNote = "Accurate distinction between 'offline after first download' vs 'offline forever'.",
                createdAt = now - 16 * hrMs,
                updatedAt = now - 15 * hrMs
            ),
            CollaborativeNote(
                id = "cn_5",
                lessonId = "les_tf",
                courseId = "crs_sr",
                authorId = s1,
                title = "FSRS vs SM-2 mental model",
                content = "SM-2 uses static multipliers and ease factors (+1/+3/+7/+14/+30d). FSRS models stability, difficulty, and retrievability per card so intervals adapt to how fast you forget.",
                upvotes = listOf(s2),
                highlighted = false,
                curatedBy = null,
                curatorNote = "",
                createdAt = now - 12 * hrMs,
                updatedAt = now - 12 * hrMs
            ),
            CollaborativeNote(
                id = "cn_6",
                lessonId = "les_tt",
                courseId = "crs_voice",
                authorId = s3,
                title = "Hold-to-talk vs 4/3/2 fluency drills",
                content = "Use ThirtyTutors when you want conversational turn-taking with persistent memory, and pair it with SpeakLoop's shrinking 4/3/2 timer when preparing for timed interviews.",
                upvotes = listOf(s1, s2),
                highlighted = false,
                curatedBy = null,
                curatorNote = "",
                createdAt = now - 10 * hrMs,
                updatedAt = now - 10 * hrMs
            ),
            CollaborativeNote(
                id = "cn_7",
                lessonId = "les_cx",
                courseId = "crs_bench",
                authorId = s2,
                title = "License check reminder before reusing snippets",
                content = "CortexLab uses CC BY-NC 4.0 (non-commercial), while Enjoy is GPL-3.0 and Nano Prompt UI has no license file. Only MIT / Apache-2.0 repos can be adapted with attribution inside AGNI.",
                upvotes = listOf(s1, s3, t1),
                highlighted = true,
                curatedBy = t1,
                curatorNote = "Essential license hygiene summary — pinned for all contributors.",
                createdAt = now - 8 * hrMs,
                updatedAt = now - 7 * hrMs
            )
        )

        return AgniSeedBundle(
            users = users,
            courses = courses,
            lessons = lessons,
            quizzes = quizzes,
            progress = progress,
            conversations = conversations,
            messages = messages,
            assignments = assignments,
            submissions = submissions,
            doubts = doubts,
            liveClasses = liveClasses,
            notes = notes,
            events = events,
            collabNotes = collabNotes
        )
    }
}

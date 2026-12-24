PROJECT TITLE :
  # StudyAI — AI-Powered Personalized Learning & Intelligent Assessment Platform
Team Name : Study Minds
Team Lead : P Nikhil
Team Members :
  1.T.saikumar
  2.N.Nivas
  3.G.Praveen
  4.Rahil sheikh
  5.Pavan Sai
  
StudyAI is a full-stack B.Tech academic learning platform built with React, TypeScript, Tailwind CSS, Express, Recharts, and server-side Google Gemini integration (`@google/genai`).

## Features

- **Landing Page**: Original StudyAI identity, dark/light theme support, platform overview, workflow, benefits, and clearly labeled example student testimonials.
- **Authentication & Profile**: Salted `scrypt` password hashing, HMAC-signed `HttpOnly` session cookies, registration collecting academic details (degree, branch, semester, subjects, goals, daily target), login, logout, and JSON account export.
- **Student Dashboard**: Daily study goal progress, real total study hours, completed lessons, average assessment score, learning streak, upcoming tasks, recent activity, weekly Recharts chart, and honest empty states for new students.
- **AI Tutor**: Server-side Gemini (`gemini-helium`) tutoring with 4 explanation styles (`simple`, `detailed`, `exam`, `step-by-step`), optional RAG document grounding with source citations, conversation history persistence, and suggested prompts.
- **RAG Knowledge Base**: Upload PDF, TXT, Markdown, CSV, or JSON documents (up to 10 MB). Extracts PDF text via `unpdf`, preprocesses and splits content with overlap, embeds chunks using `gemini-embedding-2`, stores vectors server-side, and executes hybrid vector + lexical cosine-similarity retrieval.
- **AI Study Planner**: Generate 7-day weekly timetables with subject allocation, topic priorities, revision/practice sessions, and break guidance; full task CRUD and automatic task sync.
- **AI Courses & Lessons**: Browse sample courses, search and filter by subject, generate structured lessons (definitions, worked examples, key points, exam questions, revision notes), and save to a personal library.
- **Projects & Practical Learning**: Curated sample tracks across AI, Machine Learning, Generative AI, Robotics, Web Development, Data Science, and Computer Science with expandable 5 learning objectives and persisted enrollment.
- **Notes Management**: Full CRUD notes with search, subject filtering, and one-click AI actions (Summarize, Extract Definitions, Key Points, Generate Quiz).
- **Practice Tests & Assessments**: Timed one-question-at-a-time runner supporting MCQ, True/False, and Short Answer with deterministic objective grading and clearly labeled AI-assisted short-answer evaluation.
- **Progress Analytics**: Dynamic Recharts dashboards grounded strictly in real user records, plus personalized Gemini recommendations.

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `GEMINI_API_KEY`: Required for server-side Gemini text generation and `gemini-embedding-2` RAG embeddings. Configure in AI Studio under **Settings > Secrets**.
- `APP_URL`: Optional hosted URL reference.
- `SESSION_SECRET`: Optional persistent secret for HMAC session signing (an ephemeral random key is generated in memory when omitted).

## Persistence Note

Because Firebase setup was declined during provisioning, StudyAI persists user accounts (hashed passwords only), documents, vector chunks, notes, study plans, tasks, lessons, enrollments, assessments, and chat history in a gitignored server-side JSON store (`data/studyai-store.json`) with per-user data isolation. Google sign-in and email password reset require enabling Firebase Authentication or configuring an SMTP provider.

## Commands

```bash
# Install dependencies
npm install

# Run development server (Express + Vite middleware on port 3000)
npm run dev

# Run unit tests for RAG, analytics, and assessment utilities
npx --yes tsx --test src/utils/rag.test.ts src/utils/analytics.test.ts src/utils/assessment.test.ts

# Type check & production build
npm run lint
npm run build
npm start
```

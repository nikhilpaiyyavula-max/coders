import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Film,
  LineChart,
  Moon,
  Play,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, MediaCardImage, StudyAILogo } from './ui/Primitives';
import heroStudyAiImg from '../assets/images/hero_studyai_learning_1797927260634.jpg';
import courseAiMlImg from '../assets/images/course_ai_ml_1797927262067.jpg';
import courseRoboticsImg from '../assets/images/course_robotics_systems_1797927263118.jpg';

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
  onWatchIntro?: () => void;
  onOpenVideoOptions?: () => void;
}

const FEATURES = [
  {
    icon: Brain,
    title: 'AI Tutor with Style Control',
    description:
      'Switch explanations between simple, detailed, exam-oriented, and step-by-step modes grounded in your uploaded materials.',
  },
  {
    icon: FileSearch,
    title: 'Citation-Backed RAG Library',
    description:
      'Upload lecture PDFs, markdown, or notes. Chunks are indexed with Gemini embeddings and retrieved with inline source references.',
  },
  {
    icon: Calendar,
    title: 'Adaptive Study Planner',
    description:
      'Input subjects, exam dates, and daily hours to generate structured weekly timetables with revision blocks and breaks.',
  },
  {
    icon: BookOpen,
    title: 'Structured Course & Lesson Builder',
    description:
      'Generate definitions, worked examples, key points, and exam-ready summaries across core engineering and AI subjects.',
  },
  {
    icon: ClipboardCheck,
    title: 'Intelligent Assessments',
    description:
      'Practice with timed MCQ, True/False, and short-answer tests featuring deterministic scoring and clearly marked AI-assisted review.',
  },
  {
    icon: LineChart,
    title: 'Honest Progress Analytics',
    description:
      'Track study streaks, subject accuracy, and topic weaknesses calculated strictly from your real recorded activity.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Set Your Academic Profile',
    description:
      'Enter your degree, branch, semester, active subjects, and daily study goal so every workspace tool adapts to your curriculum.',
  },
  {
    step: '02',
    title: 'Upload & Organize Knowledge',
    description:
      'Add syllabus PDFs, lecture notes, and study documents. StudyAI extracts text, chunks content, and indexes semantic embeddings.',
  },
  {
    step: '03',
    title: 'Learn, Plan & Test Continuously',
    description:
      'Ask grounded tutor questions, follow AI-generated weekly study blocks, and run timed assessments to pinpoint topics to revise.',
  },
];

const EXAMPLE_TESTIMONIALS = [
  {
    quote:
      'Before finals I used to hunt across nine PDF folders for one theorem. Uploading my OS and DBMS handouts into the RAG library cut revision prep time significantly and showed exact source snippets.',
    name: 'Ananya Deshmukh',
    role: 'B.Tech Computer Science, Semester 6 (Example Student)',
  },
  {
    quote:
      'Switching the AI Tutor to Exam-Oriented mode turned dense control-systems chapters into structured scoring points and quick self-checks that matched how our professors grade.',
    name: 'Rohan Kulkarni',
    role: 'B.Tech Robotics & Automation, Semester 5 (Example Student)',
  },
  {
    quote:
      'Seeing my real topic-by-topic accuracy after short timed quizzes made it obvious I needed more work on deadlocks instead of re-reading scheduling topics I already knew.',
    name: 'Meera Nair',
    role: 'B.Tech Data Science, Semester 4 (Example Student)',
  },
];

export function LandingPage({
  onGetStarted,
  onSignIn,
  onWatchIntro,
  onOpenVideoOptions,
}: LandingPageProps) {
  const { theme, toggleTheme } = useApp();

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#070B14] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F6F8FC]/85 dark:bg-[#070B14]/85 glass-surface">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="shrink-0 whitespace-nowrap" aria-label="StudyAI home">
            <StudyAILogo />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#benefits" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Benefits
            </a>
            <a href="#testimonials" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Examples
            </a>
          </nav>

          <Button onClick={onGetStarted} size="md">
            Get Started
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-0 w-[520px] h-[520px] rounded-full bg-violet-600/12 dark:bg-violet-600/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 left-10 w-[440px] h-[440px] rounded-full bg-cyan-500/10 dark:bg-cyan-500/12 blur-3xl"
          />

          <div className="relative max-w-7xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-violet-600 dark:text-cyan-400">
                Personalized AI Learning · RAG Knowledge Base · Adaptive Assessments
              </p>
              <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
                Learn Smarter. Achieve More.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                StudyAI brings together a Gemini-powered academic tutor, citation-grounded document retrieval, intelligent exam planning, structured lessons, notes, and adaptive assessments in one unified workspace for college students.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={onGetStarted}>
                  Get Started
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#17223B] transition-colors whitespace-nowrap shrink-0 min-h-[46px]"
                >
                  Explore Features
                </a>
                {onWatchIntro && (
                  <button
                    type="button"
                    onClick={onWatchIntro}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#0D162B] text-slate-800 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-[#152445] transition-colors whitespace-nowrap shrink-0 min-h-[46px] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Watch Intro
                  </button>
                )}
                {onOpenVideoOptions && (
                  <button
                    type="button"
                    onClick={onOpenVideoOptions}
                    aria-label="Intro video options"
                    title="Intro video options"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-[#0B1224] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#152445] transition-colors whitespace-nowrap shrink-0 min-h-[46px] cursor-pointer"
                  >
                    <Film className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Video</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-violet-600 dark:hover:text-cyan-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Already have an account? Sign in
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-stretch">
              <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800/90 bg-[#070B14] shadow-2xl animate-slow-drift min-h-[300px]">
                <MediaCardImage
                  src={heroStudyAiImg}
                  alt="StudyAI futuristic orbital glass learning workspace"
                  fallbackTitle="StudyAI Intelligent Learning Workspace"
                  className="w-full h-full object-cover min-h-[300px] max-h-[460px]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#070B14]/70 via-transparent to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-4 text-xs text-slate-200">
                  <span>Gemini Interactions API · Semantic Vector Retrieval</span>
                  <span className="font-[family-name:var(--font-mono)] tabular-nums text-cyan-300">
                    10 Modules
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Opening Key Features Showcase Strip (visible right below hero above the fold) */}
        <section
          aria-label="Core platform features"
          className="border-b border-slate-200/70 dark:border-slate-800/70 bg-white/70 dark:bg-[#0A1020]/70"
        >
          <div className="max-w-7xl mx-auto px-6 py-7 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {FEATURES.map((feature, idx) => {
              const Icon = feature.icon;
              const quickItems = [
                { title: 'AI Tutor', summary: '4 explanation modes' },
                { title: 'RAG Library', summary: 'PDF & MD semantic search' },
                { title: 'Study Planner', summary: 'Adaptive weekly schedules' },
                { title: 'AI Courses', summary: 'Lessons & exam summaries' },
                { title: 'Assessments', summary: 'Timed MCQ & short-answer' },
                { title: 'Analytics', summary: 'Streaks & weak topics' },
              ];
              const item = quickItems[idx];
              return (
                <a
                  key={feature.title}
                  href="#features"
                  className="group flex flex-col gap-1.5 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0D1528]/80 hover:border-violet-400/70 dark:hover:border-cyan-400/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className="w-4 h-4 shrink-0 text-violet-600 dark:text-cyan-400"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                      {item?.title ?? feature.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                    {item?.summary ?? feature.description}
                  </p>
                </a>
              );
            })}
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Everything required to master complex coursework
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              Built as an integrated full-stack environment where notes, documents, schedules, and assessment scores feed directly into your learning progress.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="p-6 rounded-xl bg-white dark:bg-[#0D1426] border border-slate-200/90 dark:border-slate-800/90 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="w-10 h-10 rounded-lg bg-violet-500/10 dark:bg-violet-500/15 text-violet-600 dark:text-cyan-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-slate-200/70 dark:border-slate-800/70 bg-white/50 dark:bg-[#0A1020]/50"
        >
          <div className="max-w-7xl mx-auto px-6 py-20">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                How StudyAI fits your semester workflow
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="pt-5 border-t border-slate-300 dark:border-slate-700">
                  <span className="font-[family-name:var(--font-mono)] text-sm font-semibold text-violet-600 dark:text-cyan-400 tabular-nums">
                    {item.step}.
                  </span>
                  <h3 className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits for Students */}
        <section id="benefits" className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Built for academic clarity, not fabricated vanity metrics
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Every new student starts with clean, honest empty states. As you upload handouts, finish study blocks, and complete quizzes, your charts reflect your genuine effort and gaps.
              </p>
              <ul className="mt-7 space-y-3.5 text-sm text-slate-700 dark:text-slate-300">
                {[
                  'Server-side Gemini API calls keep credentials out of the browser.',
                  'User-isolated storage keeps every student’s notes, docs, and results private.',
                  'Short-answer grading is explicitly labeled whenever AI evaluation is used.',
                  'Dark navy and crisp light themes maintain readable contrast on desktop and mobile.',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <MediaCardImage
                  src={courseAiMlImg}
                  alt="Neural matrix architecture visualization"
                  fallbackTitle="AI & Machine Learning"
                  className="w-full h-44 object-cover"
                />
                <div className="p-4 bg-white dark:bg-[#0D1426]">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    AI & Generative Systems
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Structured lessons · RAG projects
                  </p>
                </div>
              </div>
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <MediaCardImage
                  src={courseRoboticsImg}
                  alt="Robotics actuator engineering visualization"
                  fallbackTitle="Robotics & Control"
                  className="w-full h-44 object-cover"
                />
                <div className="p-4 bg-white dark:bg-[#0D1426]">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Robotics & Control
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Kinematics · Sensor fusion
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sample Testimonials (Explicitly labeled as examples) */}
        <section
          id="testimonials"
          className="border-t border-slate-200/70 dark:border-slate-800/70 bg-white/50 dark:bg-[#0A1020]/50"
        >
          <div className="max-w-7xl mx-auto px-6 py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Example student stories
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Illustrative sample testimonials showing how B.Tech learners use each StudyAI module.
                </p>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {EXAMPLE_TESTIMONIALS.map((item) => (
                <figure
                  key={item.name}
                  className="p-6 rounded-xl bg-white dark:bg-[#0D1426] border border-slate-200/90 dark:border-slate-800/90 flex flex-col justify-between"
                >
                  <blockquote className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.role}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-7xl mx-auto px-6 py-20 text-center">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Ready to organize your entire semester?
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Create your student account in under a minute and start building your personalized knowledge base and study plan.
          </p>
          <div className="mt-7 flex items-center justify-center gap-3 flex-wrap">
            <Button size="lg" onClick={onGetStarted}>
              Create Free Account
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button size="lg" variant="secondary" onClick={onSignIn}>
              Sign In
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#060A12]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-4">
            <StudyAILogo />
            <span aria-hidden="true">·</span>
            <span>Personalized Learning & Intelligent Assessment</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Workflow
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-violet-600 dark:hover:text-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

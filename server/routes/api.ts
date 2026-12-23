import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { extractText } from 'unpdf';
import {
  EMBEDDING_MODEL,
  embedSingleQuery,
  embedTexts,
  generateJson,
  generateText,
  isGeminiConfigured,
  mapGeminiError,
} from '../gemini';
import {
  createId,
  createSessionToken,
  db,
  verifyPassword,
  verifySessionToken,
} from '../store';
import { computeAnalytics } from '../../src/utils/analytics';
import { calculateAssessmentSummary, gradeObjectiveQuestion } from '../../src/utils/assessment';
import { chunkText, formatSnippet, preprocessText, retrieveTopChunks } from '../../src/utils/rag';
import type {
  AssessmentDraft,
  AssessmentQuestion,
  DifficultyLevel,
  ExplanationStyle,
  GradedQuestionResult,
  SourceCitation,
  StudyPlanDay,
} from '../../src/types/studyai';

export const apiRouter = express.Router();

const SESSION_COOKIE = 'studyai_session';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

interface AuthedRequest extends Request {
  userId?: string;
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      map[key] = decodeURIComponent(val);
    }
  }
  return map;
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 1000 * 60 * 60 * 24 * 7,
    path: '/',
  } as express.CookieOptions);
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  } as express.CookieOptions);
}

function isSameOriginMutation(req: Request): boolean {
  if (req.get('X-Requested-With') === 'StudyAI') return true;
  const origin = req.get('Origin');
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = req.get('X-Forwarded-Host')?.split(',')[0]?.trim();
    const host = req.get('Host');
    return originHost === forwardedHost || originHost === host;
  } catch {
    return false;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.get('Authorization');
  let token: string | undefined;
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    token = cookies[SESSION_COOKIE];
    usedCookie = Boolean(token);
  }

  const userId = verifySessionToken(token);
  if (!userId || !db.findUserById(userId)) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  if (usedCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({ error: 'Request origin check failed.' });
      return;
    }
  }

  req.userId = userId;
  next();
}

function sendGeminiError(res: Response, error: unknown): void {
  const mapped = mapGeminiError(error);
  res.status(mapped.status).json({ error: mapped.message });
}

function getAnalyticsForUser(userId: string) {
  const user = db.findUserById(userId);
  return computeAnalytics({
    dailyGoalHours: user?.profile.dailyGoalHours ?? 2,
    preferredSubjects: user?.profile.subjects ?? [],
    sessions: db.listSessions(userId),
    tasks: db.listTasks(userId),
    lessons: db.listLessons(userId),
    notes: db.listNotes(userId),
    assessments: db.listAssessmentResults(userId),
    documents: db.listDocuments(userId),
    enrollments: db.listEnrollments(userId),
  });
}

// ---------- Health ----------
apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: isGeminiConfigured(),
    embeddingModel: EMBEDDING_MODEL,
  });
});

// ---------- Auth ----------
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
  educationLevel: z.string().trim().min(2).max(60).default('Undergraduate'),
  degree: z.string().trim().max(80).default('B.Tech'),
  branch: z.string().trim().max(80).default('Computer Science'),
  semester: z.string().trim().max(40).default('Semester 1'),
  subjects: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
  learningGoals: z.string().trim().max(500).default(''),
  dailyGoalHours: z.number().min(0.5).max(16).default(2),
});

apiRouter.post('/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details.' });
    return;
  }
  const existing = db.findUserByEmail(parsed.data.email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user = db.createUser(parsed.data.password, {
    name: parsed.data.name,
    email: parsed.data.email,
    educationLevel: parsed.data.educationLevel,
    degree: parsed.data.degree,
    branch: parsed.data.branch,
    semester: parsed.data.semester,
    subjects: parsed.data.subjects,
    learningGoals: parsed.data.learningGoals,
    dailyGoalHours: parsed.data.dailyGoalHours,
    theme: 'dark',
    notifications: {
      dailyReminder: true,
      assessmentAlerts: true,
      studyStreakNudges: true,
    },
  });

  const token = createSessionToken(user.id);
  setSessionCookie(res, token);
  res.status(201).json({ user, token });
});

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

apiRouter.post('/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }
  const existing = db.findUserByEmail(parsed.data.email);
  if (!existing || !verifyPassword(parsed.data.password, existing.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = createSessionToken(existing.id);
  setSessionCookie(res, token);
  res.json({
    user: {
      id: existing.id,
      profile: existing.profile,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    },
    token,
  });
});

apiRouter.post('/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

apiRouter.post('/auth/forgot-password', (req, res) => {
  const emailParsed = z.object({ email: z.string().trim().email() }).safeParse(req.body);
  if (!emailParsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  res.status(200).json({
    configured: false,
    message:
      'Password reset emails are not active in local-server mode because Firebase Authentication / SMTP is not configured. Please sign in with your current password or create a new local account.',
  });
});

apiRouter.get('/auth/session', (req, res) => {
  const authHeader = req.get('Authorization');
  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    token = cookies[SESSION_COOKIE];
  }
  const userId = verifySessionToken(token);
  const user = userId ? db.findUserById(userId) : null;
  res.json({ user, aiConfigured: isGeminiConfigured() });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = db.findUserById(req.userId!);
  res.json({ user, aiConfigured: isGeminiConfigured() });
});

const profilePatchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  educationLevel: z.string().trim().min(2).max(60).optional(),
  degree: z.string().trim().max(80).optional(),
  branch: z.string().trim().max(80).optional(),
  semester: z.string().trim().max(40).optional(),
  subjects: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
  learningGoals: z.string().trim().max(500).optional(),
  dailyGoalHours: z.number().min(0.5).max(16).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  notifications: z
    .object({
      dailyReminder: z.boolean().optional(),
      assessmentAlerts: z.boolean().optional(),
      studyStreakNudges: z.boolean().optional(),
    })
    .optional(),
});

apiRouter.put('/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const parsed = profilePatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile update.' });
    return;
  }
  const updated = db.updateProfile(req.userId!, parsed.data as Parameters<typeof db.updateProfile>[1]);
  if (!updated) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: updated });
});

// ---------- Dashboard & Analytics ----------
apiRouter.get('/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const analytics = getAnalyticsForUser(userId);
  const allTasks = db.listTasks(userId);
  const today = new Date().toISOString().slice(0, 10);
  const incompleteTasks = allTasks.filter((t) => !t.completed);
  const todayTasks = incompleteTasks.filter((t) => t.dueDate <= today).slice(0, 6);
  const upcomingTasks = incompleteTasks.slice(0, 6);
  const sessions = db.listSessions(userId).slice(0, 12);
  const results = db.listAssessmentResults(userId).slice(0, 12);
  const courseProgress = {
    savedLessons: db.listLessons(userId).length,
    enrolledProjects: db.listEnrollments(userId).length,
    indexedDocuments: db.listDocuments(userId).length,
    notesCount: db.listNotes(userId).length,
  };

  res.json({
    analytics,
    todayTasks,
    upcomingTasks,
    courseProgress,
    recentSessions: sessions,
    recentAssessments: results,
    aiConfigured: isGeminiConfigured(),
  });
});

const sessionSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  topic: z.string().trim().max(120).default(''),
  minutes: z.number().int().min(5).max(600),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

apiRouter.post('/study-sessions', requireAuth, (req: AuthedRequest, res) => {
  const parsed = sessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid study session.' });
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const session = db.addSession(req.userId!, {
    subject: parsed.data.subject,
    topic: parsed.data.topic,
    minutes: parsed.data.minutes,
    date: parsed.data.date ?? today,
  });
  res.status(201).json({ session });
});

apiRouter.post('/analytics/recommendations', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.userId!;
    const user = db.findUserById(userId);
    const analytics = getAnalyticsForUser(userId);

    const hasData =
      analytics.totalStudyHours > 0 ||
      analytics.completedTasks > 0 ||
      analytics.averageScore !== null ||
      analytics.completedLessons > 0;

    if (!hasData) {
      res.status(400).json({
        error:
          'Log a study session, complete a task, or take a practice assessment first so AI recommendations are grounded in your real data.',
      });
      return;
    }

    const prompt = `Analyze this student's actual academic data and provide concise, actionable personalized study recommendations in clean Markdown (4-5 bullet points with specific next steps). Do not fabricate any metrics.

Student profile: ${user?.profile.degree ?? ''} ${user?.profile.branch ?? ''}, ${user?.profile.semester ?? ''}.
Goals: ${user?.profile.learningGoals || 'General academic mastery'}.
Total study hours: ${analytics.totalStudyHours}
Daily goal hours: ${analytics.dailyGoalHours}
Learning streak days: ${analytics.learningStreakDays}
Tasks completed: ${analytics.completedTasks} / ${analytics.totalTasks}
Completed lessons: ${analytics.completedLessons}
Average assessment score: ${analytics.averageScore === null ? 'No assessments yet' : `${analytics.averageScore}%`}
Overall accuracy: ${analytics.accuracyPercent === null ? 'No assessments yet' : `${analytics.accuracyPercent}%`}
Subject performance: ${JSON.stringify(analytics.subjectPerformance)}
Topic strengths: ${JSON.stringify(analytics.topicStrengths)}
Topics requiring improvement: ${JSON.stringify(analytics.topicWeaknesses)}`;

    const recommendations = await generateText({
      prompt,
      systemInstruction:
        'You are an academic advisor for college students. Be direct, practical, encouraging, and strictly grounded in the supplied numbers.',
      thinkingLevel: 'low',
    });

    res.json({ recommendations });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// ---------- Notes ----------
const noteCreateSchema = z.object({
  title: z.string().trim().min(1).max(140),
  subject: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(''),
  content: z.string().trim().min(1).max(20000),
});

apiRouter.get('/notes', requireAuth, (req: AuthedRequest, res) => {
  res.json({ notes: db.listNotes(req.userId!) });
});

apiRouter.post('/notes', requireAuth, (req: AuthedRequest, res) => {
  const parsed = noteCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid note fields.' });
    return;
  }
  const note = db.addNote(req.userId!, parsed.data);
  res.status(201).json({ note });
});

apiRouter.put('/notes/:id', requireAuth, (req: AuthedRequest, res) => {
  const parsed = noteCreateSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid note update.' });
    return;
  }
  const note = db.updateNote(req.userId!, req.params.id, parsed.data);
  if (!note) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  res.json({ note });
});

apiRouter.delete('/notes/:id', requireAuth, (req: AuthedRequest, res) => {
  const deleted = db.deleteNote(req.userId!, req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  res.json({ ok: true });
});

const noteAiSchema = z.object({
  action: z.enum(['summary', 'definitions', 'key_points', 'quiz']),
});

apiRouter.post('/notes/:id/ai', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = noteAiSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Unsupported note AI action.' });
    return;
  }
  const note = db.findNote(req.userId!, req.params.id);
  if (!note) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }

  const instructions: Record<string, string> = {
    summary: 'Write a crisp, high-retention academic summary of these notes in clear paragraphs and bullet takeaways.',
    definitions: 'Extract all important terms and definitions from these notes as a clean Markdown bullet list (**Term**: Definition).',
    key_points: 'Extract the most exam-relevant key points, formulas, and core takeaways as numbered concise bullets.',
    quiz: 'Generate 5 practice quiz questions (3 MCQ with 4 options, 1 True/False, 1 Short Answer) based strictly on these notes, followed by a brief Answer Key section.',
  };

  try {
    const output = await generateText({
      prompt: `${instructions[parsed.data.action]}\n\nNote Title: ${note.title}\nSubject: ${note.subject}\n\nNote Content:\n${note.content}`,
      systemInstruction: 'You are an expert university study assistant. Format cleanly in Markdown.',
      thinkingLevel: 'low',
    });

    const aiFieldMap = {
      summary: 'summary',
      definitions: 'definitions',
      key_points: 'keyPoints',
      quiz: 'quizQuestions',
    } as const;

    const updated = db.updateNote(req.userId!, note.id, {
      aiOutputs: { [aiFieldMap[parsed.data.action]]: output },
    });

    res.json({ output, note: updated });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// ---------- Tasks & Study Planner ----------
const taskSchema = z.object({
  title: z.string().trim().min(1).max(160),
  subject: z.string().trim().min(1).max(80),
  topic: z.string().trim().max(120).default(''),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationMinutes: z.number().int().min(5).max(480).default(45),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  kind: z.enum(['study', 'revision', 'practice', 'break']).default('study'),
  completed: z.boolean().optional(),
  planId: z.string().optional(),
});

apiRouter.get('/tasks', requireAuth, (req: AuthedRequest, res) => {
  res.json({ tasks: db.listTasks(req.userId!) });
});

apiRouter.post('/tasks', requireAuth, (req: AuthedRequest, res) => {
  const parsed = taskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid task details.' });
    return;
  }
  const task = db.addTask(req.userId!, {
    ...parsed.data,
    completed: Boolean(parsed.data.completed),
    completedAt: parsed.data.completed ? new Date().toISOString() : undefined,
  });
  res.status(201).json({ task });
});

apiRouter.put('/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const parsed = taskSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid task update.' });
    return;
  }
  const task = db.updateTask(req.userId!, req.params.id, parsed.data);
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  res.json({ task });
});

apiRouter.delete('/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  if (!db.deleteTask(req.userId!, req.params.id)) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  res.json({ ok: true });
});

apiRouter.get('/plans', requireAuth, (req: AuthedRequest, res) => {
  res.json({ plans: db.listPlans(req.userId!) });
});

apiRouter.delete('/plans/:id', requireAuth, (req: AuthedRequest, res) => {
  if (!db.deletePlan(req.userId!, req.params.id)) {
    res.status(404).json({ error: 'Study plan not found.' });
    return;
  }
  res.json({ ok: true });
});

const planGenerateSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  subjects: z.array(z.string().trim().min(1).max(80)).min(1).max(10),
  topics: z.string().trim().max(1000).default(''),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dailyHours: z.number().min(0.5).max(12),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  goals: z.string().trim().max(500).default(''),
  addTasks: z.boolean().default(true),
});

apiRouter.post('/plans/generate', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = planGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid study plan parameters.' });
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  try {
    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        timeAllocation: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              subject: { type: 'string' },
              hoursPerWeek: { type: 'number' },
              percentage: { type: 'number' },
            },
            required: ['subject', 'hoursPerWeek', 'percentage'],
          },
        },
        priorities: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              topic: { type: 'string' },
              subject: { type: 'string' },
              priority: { type: 'string', enum: ['high', 'medium', 'low'] },
              reason: { type: 'string' },
            },
            required: ['topic', 'subject', 'priority', 'reason'],
          },
        },
        breakRecommendations: {
          type: 'array',
          items: { type: 'string' },
        },
        dailyTimetable: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              day: { type: 'string' },
              date: { type: 'string' },
              focus: { type: 'string' },
              blocks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    time: { type: 'string' },
                    subject: { type: 'string' },
                    topic: { type: 'string' },
                    durationMinutes: { type: 'integer' },
                    kind: { type: 'string', enum: ['study', 'revision', 'practice', 'break'] },
                    notes: { type: 'string' },
                  },
                  required: ['time', 'subject', 'topic', 'durationMinutes', 'kind', 'notes'],
                },
              },
            },
            required: ['day', 'date', 'focus', 'blocks'],
          },
        },
      },
      required: ['title', 'timeAllocation', 'priorities', 'breakRecommendations', 'dailyTimetable'],
    };

    const generated = await generateJson<{
      title: string;
      timeAllocation: Array<{ subject: string; hoursPerWeek: number; percentage: number }>;
      priorities: Array<{ topic: string; subject: string; priority: 'high' | 'medium' | 'low'; reason: string }>;
      breakRecommendations: string[];
      dailyTimetable: StudyPlanDay[];
    }>({
      prompt: `Build a realistic 7-day personalized study plan starting from ${todayStr} leading toward exam date ${parsed.data.examDate}.
Subjects: ${parsed.data.subjects.join(', ')}
Specific topics to cover: ${parsed.data.topics || 'Core high-weightage syllabus concepts'}
Available daily study hours: ${parsed.data.dailyHours} hours
Difficulty level: ${parsed.data.difficulty}
Goals: ${parsed.data.goals || 'Master concepts and score strongly'}
Include dedicated study, revision, practice, and short break blocks each day. Ensure dates follow YYYY-MM-DD starting on ${todayStr}.`,
      systemInstruction:
        'You are an expert academic planning strategist. Produce balanced, realistic timetables respecting the daily hour budget.',
      schema,
      thinkingLevel: 'low',
    });

    const plan = db.addPlan(req.userId!, {
      title: parsed.data.title || generated.title || `${parsed.data.subjects[0]} Study Plan`,
      subjects: parsed.data.subjects,
      examDate: parsed.data.examDate,
      dailyHours: parsed.data.dailyHours,
      difficulty: parsed.data.difficulty as DifficultyLevel,
      goals: parsed.data.goals,
      timeAllocation: generated.timeAllocation ?? [],
      priorities: generated.priorities ?? [],
      breakRecommendations: generated.breakRecommendations ?? [],
      dailyTimetable: generated.dailyTimetable ?? [],
    });

    const createdTasks = [];
    if (parsed.data.addTasks && Array.isArray(plan.dailyTimetable)) {
      for (const day of plan.dailyTimetable.slice(0, 7)) {
        const nonBreaks = day.blocks.filter((b) => b.kind !== 'break').slice(0, 2);
        for (const blk of nonBreaks) {
          const validDate = /^\d{4}-\d{2}-\d{2}$/.test(day.date) ? day.date : todayStr;
          createdTasks.push(
            db.addTask(req.userId!, {
              planId: plan.id,
              title: `${blk.subject}: ${blk.topic}`,
              subject: blk.subject,
              topic: blk.topic,
              dueDate: validDate,
              durationMinutes: Math.max(15, Math.min(240, blk.durationMinutes || 45)),
              priority: blk.kind === 'practice' ? 'high' : 'medium',
              kind: blk.kind,
              completed: false,
            })
          );
        }
      }
    }

    res.status(201).json({ plan, tasksAdded: createdTasks.length });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// ---------- Lessons / Courses Library ----------
apiRouter.get('/lessons', requireAuth, (req: AuthedRequest, res) => {
  res.json({ lessons: db.listLessons(req.userId!) });
});

apiRouter.delete('/lessons/:id', requireAuth, (req: AuthedRequest, res) => {
  if (!db.deleteLesson(req.userId!, req.params.id)) {
    res.status(404).json({ error: 'Lesson not found.' });
    return;
  }
  res.json({ ok: true });
});

const lessonGenerateSchema = z.object({
  courseId: z.string().max(80).optional(),
  subject: z.string().trim().min(1).max(100),
  topic: z.string().trim().min(2).max(160),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  saveToLibrary: z.boolean().default(true),
});

apiRouter.post('/lessons/generate', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = lessonGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid lesson request.' });
    return;
  }

  try {
    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        structuredContent: { type: 'string' },
        definitions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              term: { type: 'string' },
              definition: { type: 'string' },
            },
            required: ['term', 'definition'],
          },
        },
        examples: { type: 'array', items: { type: 'string' } },
        keyPoints: { type: 'array', items: { type: 'string' } },
        importantQuestions: { type: 'array', items: { type: 'string' } },
        examNotes: { type: 'string' },
      },
      required: [
        'title',
        'summary',
        'structuredContent',
        'definitions',
        'examples',
        'keyPoints',
        'importantQuestions',
        'examNotes',
      ],
    };

    const generated = await generateJson<{
      title: string;
      summary: string;
      structuredContent: string;
      definitions: Array<{ term: string; definition: string }>;
      examples: string[];
      keyPoints: string[];
      importantQuestions: string[];
      examNotes: string;
    }>({
      prompt: `Generate a comprehensive, university-level structured lesson for:
Subject: ${parsed.data.subject}
Topic: ${parsed.data.topic}
Difficulty: ${parsed.data.difficulty}

Use clean Markdown inside "structuredContent" (headings, concise explanations, formulas or code if relevant). Provide clear definitions, concrete worked examples, high-yield key points, likely exam questions, and crisp exam-oriented revision notes.`,
      systemInstruction:
        'You are a senior university professor designing clear, accurate, exam-ready lessons.',
      schema,
      thinkingLevel: 'low',
    });

    if (parsed.data.saveToLibrary) {
      const lesson = db.addLesson(req.userId!, {
        courseId: parsed.data.courseId,
        subject: parsed.data.subject,
        topic: parsed.data.topic,
        difficulty: parsed.data.difficulty,
        ...generated,
      });
      res.status(201).json({ lesson, saved: true });
      return;
    }

    res.json({
      lesson: {
        id: createId('tmp'),
        userId: req.userId!,
        courseId: parsed.data.courseId,
        subject: parsed.data.subject,
        topic: parsed.data.topic,
        difficulty: parsed.data.difficulty,
        createdAt: new Date().toISOString(),
        ...generated,
      },
      saved: false,
    });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// ---------- Project Enrollments ----------
apiRouter.get('/enrollments', requireAuth, (req: AuthedRequest, res) => {
  res.json({ enrollments: db.listEnrollments(req.userId!) });
});

apiRouter.post('/enrollments', requireAuth, (req: AuthedRequest, res) => {
  const parsed = z.object({ projectId: z.string().trim().min(1).max(100) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Project ID is required.' });
    return;
  }
  const enrollment = db.addEnrollment(req.userId!, parsed.data.projectId);
  res.status(201).json({ enrollment });
});

apiRouter.delete('/enrollments/:projectId', requireAuth, (req: AuthedRequest, res) => {
  if (!db.deleteEnrollment(req.userId!, req.params.projectId)) {
    res.status(404).json({ error: 'Enrollment not found.' });
    return;
  }
  res.json({ ok: true });
});

// ---------- Assessments ----------
apiRouter.get('/assessments/results', requireAuth, (req: AuthedRequest, res) => {
  res.json({ results: db.listAssessmentResults(req.userId!) });
});

const assessmentGenerateSchema = z.object({
  subject: z.string().trim().min(1).max(100),
  topic: z.string().trim().min(2).max(160),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  questionCount: z.number().int().min(3).max(15),
  questionTypes: z
    .array(z.enum(['mcq', 'true_false', 'short_answer']))
    .min(1)
    .default(['mcq', 'true_false', 'short_answer']),
});

apiRouter.post('/assessments/generate', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = assessmentGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid assessment settings.' });
    return;
  }

  try {
    const schema = {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['mcq', 'true_false', 'short_answer'] },
              prompt: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
              topic: { type: 'string' },
            },
            required: ['type', 'prompt', 'correctAnswer', 'explanation', 'topic'],
          },
        },
      },
      required: ['questions'],
    };

    const raw = await generateJson<{
      questions: Array<Omit<AssessmentQuestion, 'id'>>;
    }>({
      prompt: `Generate exactly ${parsed.data.questionCount} college-level practice assessment questions.
Subject: ${parsed.data.subject}
Topic: ${parsed.data.topic}
Difficulty: ${parsed.data.difficulty}
Allowed question types: ${parsed.data.questionTypes.join(', ')}

Rules:
- For "mcq": include exactly 4 distinct options in "options", and "correctAnswer" MUST match one of those exact option strings verbatim.
- For "true_false": set "options" to ["True", "False"], and "correctAnswer" to "True" or "False".
- For "short_answer": set "options" to [], and provide a concise model answer in "correctAnswer".
- Provide a specific sub-topic name in "topic" and a clear academic explanation in "explanation".`,
      systemInstruction: 'You are an expert university examiner crafting rigorous, unambiguous assessment items.',
      schema,
      thinkingLevel: 'low',
    });

    const questions: AssessmentQuestion[] = (raw.questions ?? []).slice(0, parsed.data.questionCount).map((q, idx) => ({
      id: `q_${idx + 1}`,
      type: q.type,
      prompt: q.prompt,
      options: q.type === 'true_false' ? ['True', 'False'] : q.options ?? [],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      topic: q.topic || parsed.data.topic,
    }));

    if (questions.length === 0) {
      res.status(502).json({ error: 'No valid questions were generated. Please try again.' });
      return;
    }

    const draft: AssessmentDraft = {
      id: createId('asm'),
      subject: parsed.data.subject,
      topic: parsed.data.topic,
      difficulty: parsed.data.difficulty,
      durationMinutes: Math.max(5, Math.round(questions.length * 1.5)),
      questions,
      createdAt: new Date().toISOString(),
    };

    res.json({ assessment: draft });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

const submitAssessmentSchema = z.object({
  assessmentId: z.string().min(1),
  subject: z.string().trim().min(1).max(100),
  topic: z.string().trim().min(1).max(160),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  durationSeconds: z.number().int().min(0).max(7200),
  questions: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(['mcq', 'true_false', 'short_answer']),
        prompt: z.string(),
        options: z.array(z.string()).optional(),
        correctAnswer: z.string(),
        explanation: z.string(),
        topic: z.string(),
      })
    )
    .min(1)
    .max(20),
  answers: z.record(z.string(), z.string()),
});

apiRouter.post('/assessments/submit', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = submitAssessmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assessment submission payload.' });
    return;
  }

  const breakdown: GradedQuestionResult[] = [];
  const shortAnswers: Array<{ question: AssessmentQuestion; answer: string; idx: number }> = [];

  for (let i = 0; i < parsed.data.questions.length; i += 1) {
    const q = parsed.data.questions[i];
    const userAnswer = parsed.data.answers[q.id] ?? '';
    if (q.type === 'short_answer') {
      shortAnswers.push({ question: q, answer: userAnswer, idx: i });
      breakdown.push({
        questionId: q.id,
        prompt: q.prompt,
        type: q.type,
        topic: q.topic,
        userAnswer: userAnswer.trim(),
        correctAnswer: q.correctAnswer,
        isCorrect: false,
        scoreEarned: 0,
        feedback: userAnswer.trim() ? 'Pending AI-assisted review.' : 'No answer submitted.',
        explanation: q.explanation,
        evaluationMethod: 'ai_assisted',
      });
    } else {
      breakdown.push(gradeObjectiveQuestion(q, userAnswer));
    }
  }

  // Evaluate non-empty short answers with Gemini if configured
  const nonEmptyShorts = shortAnswers.filter((s) => s.answer.trim().length > 0);
  if (nonEmptyShorts.length > 0 && isGeminiConfigured()) {
    try {
      const schema = {
        type: 'object',
        properties: {
          evaluations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                questionId: { type: 'string' },
                score: { type: 'number' },
                isCorrect: { type: 'boolean' },
                feedback: { type: 'string' },
              },
              required: ['questionId', 'score', 'isCorrect', 'feedback'],
            },
          },
        },
        required: ['evaluations'],
      };

      const graded = await generateJson<{
        evaluations: Array<{ questionId: string; score: number; isCorrect: boolean; feedback: string }>;
      }>({
        prompt: `Grade these student short-answer responses against each model answer on a 0.0 to 1.0 scale (0 = incorrect/off-topic, 0.5 = partially correct, 1.0 = accurate and complete). Provide concise, constructive feedback.

Items:
${JSON.stringify(
  nonEmptyShorts.map((item) => ({
    questionId: item.question.id,
    prompt: item.question.prompt,
    modelAnswer: item.question.correctAnswer,
    studentAnswer: item.answer.trim(),
  }))
)}`,
        systemInstruction: 'You are a fair, rigorous university grader. Evaluate conceptual accuracy.',
        schema,
        thinkingLevel: 'low',
      });

      const byId = new Map((graded.evaluations ?? []).map((e) => [e.questionId, e]));
      for (const s of nonEmptyShorts) {
        const evalRes = byId.get(s.question.id);
        if (evalRes) {
          const clamped = Math.max(0, Math.min(1, Number(evalRes.score.toFixed(2))));
          breakdown[s.idx] = {
            ...breakdown[s.idx],
            scoreEarned: clamped,
            isCorrect: clamped >= 0.7 || evalRes.isCorrect,
            feedback: `${evalRes.feedback} (AI-assisted evaluation)`,
            evaluationMethod: 'ai_assisted',
          };
        }
      }
    } catch {
      // Leave honest fallback note if Gemini evaluation temporarily fails
      for (const s of nonEmptyShorts) {
        breakdown[s.idx] = {
          ...breakdown[s.idx],
          feedback:
            'AI-assisted grading was temporarily unavailable. Please compare your response with the model answer below.',
        };
      }
    }
  } else if (nonEmptyShorts.length > 0) {
    for (const s of nonEmptyShorts) {
      breakdown[s.idx] = {
        ...breakdown[s.idx],
        feedback:
          'AI-assisted evaluation requires GEMINI_API_KEY configuration. Compare your answer against the model answer.',
      };
    }
  }

  const summary = calculateAssessmentSummary(breakdown);
  const weakTopics = breakdown.filter((b) => !b.isCorrect).map((b) => b.topic);
  const uniqueWeak = Array.from(new Set(weakTopics)).slice(0, 4);

  const performanceFeedback =
    summary.percentage >= 85
      ? `Strong mastery of ${parsed.data.topic}. Consider advancing to harder problems or teaching the concepts back to reinforce retention.`
      : summary.percentage >= 65
      ? `Solid foundation in ${parsed.data.topic}.${uniqueWeak.length ? ` Focus revision on: ${uniqueWeak.join(', ')}.` : ''}`
      : `Good diagnostic baseline.${uniqueWeak.length ? ` Prioritize reviewing: ${uniqueWeak.join(', ')}.` : ''} Revisit explanations below and retry after a focused study session.`;

  const result = db.addAssessmentResult(req.userId!, {
    assessmentId: parsed.data.assessmentId,
    subject: parsed.data.subject,
    topic: parsed.data.topic,
    difficulty: parsed.data.difficulty,
    totalQuestions: summary.totalQuestions,
    earnedPoints: summary.earnedPoints,
    percentage: summary.percentage,
    durationSeconds: parsed.data.durationSeconds,
    aiAssistedCount: summary.aiAssistedCount,
    breakdown,
    performanceFeedback,
  });

  res.status(201).json({ result });
});

// ---------- RAG Documents & Vector Search ----------
const ALLOWED_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json', '.pdf']);

function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

apiRouter.get('/documents', requireAuth, (req: AuthedRequest, res) => {
  res.json({
    documents: db.listDocuments(req.userId!),
    aiConfigured: isGeminiConfigured(),
    embeddingModel: EMBEDDING_MODEL,
  });
});

apiRouter.post('/documents/upload', requireAuth, upload.single('file'), async (req: AuthedRequest, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select a document file to upload.' });
    return;
  }

  const ext = getFileExtension(file.originalname);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    res.status(400).json({
      error: 'Unsupported file type. Upload PDF, TXT, Markdown (.md), CSV, or JSON documents.',
    });
    return;
  }

  const subject = z.string().trim().min(1).max(80).safeParse(req.body?.subject).success
    ? String(req.body.subject).trim()
    : 'General';

  let extractedText = '';
  try {
    if (ext === '.pdf') {
      const pdfResult = await extractText(new Uint8Array(file.buffer), { mergePages: true });
      extractedText = Array.isArray(pdfResult.text) ? pdfResult.text.join('\n\n') : pdfResult.text;
    } else {
      extractedText = file.buffer.toString('utf8');
    }
  } catch (err) {
    res.status(422).json({
      error:
        err instanceof Error
          ? `Could not extract text from ${file.originalname}: ${err.message}`
          : 'Could not extract readable text from the uploaded file.',
    });
    return;
  }

  const cleaned = preprocessText(extractedText);
  if (cleaned.length < 20) {
    res.status(422).json({
      error:
        'Not enough readable text was found in this document (scanned image-only PDFs are not supported for text extraction yet).',
    });
    return;
  }

  const rawChunks = chunkText(cleaned, 900, 150).slice(0, 80); // bound per-doc chunks
  let status: 'indexed' | 'keyword_only' = 'keyword_only';
  let statusNote = 'Indexed with lexical retrieval (add GEMINI_API_KEY in Settings > Secrets for vector embeddings).';
  let embeddingModel = 'lexical';
  let vectors: number[][] | null = null;

  if (isGeminiConfigured()) {
    try {
      vectors = await embedTexts(rawChunks.map((c) => c.text));
      if (vectors && vectors.length === rawChunks.length) {
        status = 'indexed';
        embeddingModel = EMBEDDING_MODEL;
        statusNote = `Indexed ${rawChunks.length} semantic chunks with ${EMBEDDING_MODEL}.`;
      }
    } catch (err) {
      const mapped = mapGeminiError(err);
      status = 'keyword_only';
      embeddingModel = 'lexical';
      statusNote = `Text extracted and searchable by keyword; embedding generation failed (${mapped.message}).`;
    }
  }

  const document = db.addDocumentWithChunks(
    req.userId!,
    {
      name: file.originalname.slice(0, 140),
      mimeType: file.mimetype || 'application/octet-stream',
      sizeBytes: file.size,
      subject,
      chunkCount: rawChunks.length,
      embeddingModel,
      status,
      statusNote,
    },
    rawChunks.map((c, idx) => ({
      chunkIndex: c.index,
      text: c.text,
      embedding: vectors?.[idx] ?? [],
      tokenCount: c.tokenCount,
    }))
  );

  res.status(201).json({ document });
});

apiRouter.post('/documents/search', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      query: z.string().trim().min(2).max(500),
      topK: z.number().int().min(1).max(10).default(5),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid search query.' });
    return;
  }

  const chunks = db.listDocumentChunks(req.userId!);
  if (chunks.length === 0) {
    res.json({ results: [], retrievalMode: 'none' });
    return;
  }

  const hasVectorChunks = chunks.some((c) => c.embedding.length > 0);
  let queryVec: number[] | null = null;
  if (hasVectorChunks && isGeminiConfigured()) {
    try {
      queryVec = await embedSingleQuery(parsed.data.query);
    } catch {
      queryVec = null;
    }
  }

  const ranked = retrieveTopChunks(
    parsed.data.query,
    queryVec,
    chunks,
    parsed.data.topK,
    queryVec ? 0.15 : 0.08
  );

  res.json({
    retrievalMode: queryVec ? 'hybrid_vector_lexical' : 'lexical',
    results: ranked.map((r) => ({
      documentId: r.documentId,
      documentName: r.documentName,
      chunkIndex: r.chunkIndex,
      snippet: formatSnippet(r.text, 340),
      text: r.text,
      score: r.score,
      method: r.method,
    })),
  });
});

apiRouter.delete('/documents/:id', requireAuth, (req: AuthedRequest, res) => {
  if (!db.deleteDocument(req.userId!, req.params.id)) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  res.json({ ok: true });
});

function getDocumentSourceText(userId: string, docId: string): {
  doc: ReturnType<typeof db.listDocuments>[number] | null;
  sourceText: string;
} {
  const doc = db.listDocuments(userId).find((d) => d.id === docId) ?? null;
  if (!doc) return { doc: null, sourceText: '' };
  const chunks = db
    .listDocumentChunks(userId)
    .filter((c) => c.documentId === docId)
    .sort((a, b) => a.chunkIndex - b.chunkIndex);
  const combined = chunks.map((c) => c.text).join('\n\n');
  return { doc, sourceText: combined.slice(0, 14000) };
}

apiRouter.post('/documents/:id/generate-notes', requireAuth, async (req: AuthedRequest, res) => {
  const { doc, sourceText } = getDocumentSourceText(req.userId!, req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (!sourceText.trim()) {
    res.status(400).json({ error: 'This document has no extracted text to summarize.' });
    return;
  }

  try {
    const content = await generateText({
      prompt: `Generate well-structured, exam-ready study notes strictly grounded in the document excerpt below.

Document Title: ${doc.name}
Subject: ${doc.subject}

Format the notes in clean Markdown using these sections:
1. ## Overview
2. ## Key Concepts
3. ## Definitions & Terms
4. ## Important Formulas, Steps, or Mechanisms (include only if present in the source)
5. ## Exam Revision Takeaways

Do not invent facts not supported by the source. Keep bullet points concise, accurate, and easy to revise.

Source Content:
${sourceText}`,
      systemInstruction:
        'You are a careful academic note-taking assistant. Only synthesize claims directly supported by the provided document text.',
      thinkingLevel: 'low',
    });

    const cleanName = doc.name.replace(/\.[^.]+$/, '').slice(0, 90);
    const note = db.addNote(req.userId!, {
      title: `AI Notes: ${cleanName}`,
      subject: doc.subject,
      description: `AI-generated structured study notes from ${doc.name}.`,
      content,
      aiOutputs: {
        summary: content.slice(0, 900),
      },
    });

    res.status(201).json({ note });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

const docQuestionsSchema = z.object({
  questionCount: z.number().int().min(3).max(10).default(5),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
});

apiRouter.post('/documents/:id/generate-questions', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = docQuestionsSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid quiz settings.' });
    return;
  }

  const { doc, sourceText } = getDocumentSourceText(req.userId!, req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (!sourceText.trim()) {
    res.status(400).json({ error: 'This document has no extracted text to generate questions from.' });
    return;
  }

  const schema = {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['mcq', 'true_false', 'short_answer'] },
            prompt: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
            correctAnswer: { type: 'string' },
            explanation: { type: 'string' },
            topic: { type: 'string' },
          },
          required: ['type', 'prompt', 'options', 'correctAnswer', 'explanation', 'topic'],
        },
      },
    },
    required: ['questions'],
  };

  try {
    const raw = await generateJson<{
      questions: Array<{
        type: 'mcq' | 'true_false' | 'short_answer';
        prompt: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
        topic: string;
      }>;
    }>({
      prompt: `Generate exactly ${parsed.data.questionCount} exam-style practice questions strictly grounded in the document excerpt below.

Document Title: ${doc.name}
Subject: ${doc.subject}
Difficulty: ${parsed.data.difficulty}
Include a balanced mix of "mcq", "true_false", and at most one "short_answer" question when appropriate.

Rules:
- Every answer and explanation MUST come strictly from the provided source text.
- For "mcq": include exactly 4 distinct options in "options", and "correctAnswer" MUST match one option string verbatim.
- For "true_false": set "options" to ["True", "False"], and "correctAnswer" to "True" or "False".
- For "short_answer": set "options" to [], and provide a concise model answer in "correctAnswer".

Source Content:
${sourceText}`,
      systemInstruction:
        'You are an expert university examiner creating faithful, unambiguous assessment items solely from the provided study document.',
      schema,
      thinkingLevel: 'low',
    });

    const cleanName = doc.name.replace(/\.[^.]+$/, '').slice(0, 120);
    const questions: AssessmentQuestion[] = (raw.questions ?? [])
      .slice(0, parsed.data.questionCount)
      .map((q, idx) => ({
        id: `dq_${idx + 1}`,
        type: q.type,
        prompt: q.prompt,
        options: q.type === 'true_false' ? ['True', 'False'] : q.options ?? [],
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        topic: q.topic || cleanName,
      }));

    if (questions.length === 0) {
      res.status(502).json({ error: 'No valid questions could be generated from this document.' });
      return;
    }

    const draft: AssessmentDraft = {
      id: createId('asm'),
      subject: doc.subject,
      topic: cleanName,
      difficulty: parsed.data.difficulty,
      durationMinutes: Math.max(5, Math.round(questions.length * 1.5)),
      questions,
      createdAt: new Date().toISOString(),
    };

    res.json({ assessment: draft });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// ---------- AI Tutor ----------
apiRouter.get('/tutor/history', requireAuth, (req: AuthedRequest, res) => {
  res.json({ messages: db.listChat(req.userId!) });
});

apiRouter.delete('/tutor/history', requireAuth, (req: AuthedRequest, res) => {
  db.clearChat(req.userId!);
  res.json({ ok: true });
});

const tutorAskSchema = z.object({
  message: z.string().trim().min(1).max(3000),
  style: z.enum(['simple', 'detailed', 'exam', 'step-by-step']).default('simple'),
  subject: z.string().trim().max(80).default('General'),
  useRag: z.boolean().default(true),
});

const STYLE_PROMPTS: Record<ExplanationStyle, string> = {
  simple: 'Explain in clear, beginner-friendly language using intuitive analogies and short paragraphs.',
  detailed: 'Provide a thorough, rigorous college-level explanation covering theory, trade-offs, and practical nuances.',
  exam: 'Format as an exam-oriented answer with crisp definitions, bulleted scoring points, formulas if relevant, and common pitfalls to avoid.',
  'step-by-step': 'Break the explanation or solution down into numbered sequential steps, verifying each step clearly.',
};

apiRouter.post('/tutor/ask', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = tutorAskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a question for the AI Tutor.' });
    return;
  }

  const userId = req.userId!;
  const recentHistory = db.listChat(userId).slice(-6);

  // Retrieve relevant RAG context from user's uploaded documents
  let sources: SourceCitation[] = [];
  let ragContext = '';

  if (parsed.data.useRag) {
    const chunks = db.listDocumentChunks(userId);
    if (chunks.length > 0) {
      let queryVec: number[] | null = null;
      const hasVectors = chunks.some((c) => c.embedding.length > 0);
      if (hasVectors && isGeminiConfigured()) {
        try {
          queryVec = await embedSingleQuery(parsed.data.message);
        } catch {
          queryVec = null;
        }
      }
      const hits = retrieveTopChunks(
        parsed.data.message,
        queryVec,
        chunks,
        4,
        queryVec ? 0.2 : 0.12
      );
      if (hits.length > 0) {
        sources = hits.map((h) => ({
          documentId: h.documentId,
          documentName: h.documentName,
          chunkIndex: h.chunkIndex,
          snippet: formatSnippet(h.text, 220),
          score: h.score,
        }));
        ragContext = hits
          .map(
            (h, i) =>
              `[Source ${i + 1}: ${h.documentName}, chunk ${h.chunkIndex + 1}]\n${h.text}`
          )
          .join('\n\n');
      }
    }
  }

  const conversationSnippet = recentHistory
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content.slice(0, 600)}`)
    .join('\n');

  const composedPrompt = `${ragContext ? `Retrieved context from the student's uploaded documents:\n${ragContext}\n\nWhen citing retrieved context, refer to [Source N].\n\n` : ''}${conversationSnippet ? `Recent conversation:\n${conversationSnippet}\n\n` : ''}Subject focus: ${parsed.data.subject}
Student question: ${parsed.data.message}`;

  try {
    const answer = await generateText({
      prompt: composedPrompt,
      systemInstruction: `You are StudyAI Tutor, a patient and authoritative university-level academic tutor. ${STYLE_PROMPTS[parsed.data.style]} Format responses cleanly in Markdown (use fenced code blocks when explaining programming code). Never fabricate source citations.`,
      thinkingLevel: parsed.data.style === 'detailed' ? 'medium' : 'low',
    });

    const userMsg = db.addChatMessage(userId, {
      role: 'user',
      content: parsed.data.message,
      style: parsed.data.style,
      subject: parsed.data.subject,
    });

    const assistantMsg = db.addChatMessage(userId, {
      role: 'assistant',
      content: answer,
      style: parsed.data.style,
      subject: parsed.data.subject,
      usedRag: sources.length > 0,
      sources: sources.length > 0 ? sources : undefined,
    });

    res.status(201).json({ userMessage: userMsg, assistantMessage: assistantMsg });
  } catch (err) {
    sendGeminiError(res, err);
  }
});

// ---------- Account Export ----------
apiRouter.get('/account/export', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  res.json({
    exportedAt: new Date().toISOString(),
    user: db.findUserById(userId),
    sessions: db.listSessions(userId),
    tasks: db.listTasks(userId),
    plans: db.listPlans(userId),
    notes: db.listNotes(userId),
    lessons: db.listLessons(userId),
    enrollments: db.listEnrollments(userId),
    assessments: db.listAssessmentResults(userId),
    documents: db.listDocuments(userId),
    chatHistory: db.listChat(userId),
  });
});

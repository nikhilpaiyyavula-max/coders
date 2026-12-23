import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AssessmentResult,
  ChatMessage,
  DocumentChunk,
  DocumentRecord,
  LessonRecord,
  NoteRecord,
  ProjectEnrollment,
  StudentProfile,
  StudyPlan,
  StudySession,
  StudyTask,
  UserAccount,
} from '../src/types/studyai';

interface StoredUser extends UserAccount {
  passwordHash: string;
}

interface DatabaseState {
  users: StoredUser[];
  sessions: StudySession[];
  tasks: StudyTask[];
  plans: StudyPlan[];
  notes: NoteRecord[];
  lessons: LessonRecord[];
  enrollments: ProjectEnrollment[];
  assessmentResults: AssessmentResult[];
  chatHistory: ChatMessage[];
  documents: DocumentRecord[];
  documentChunks: DocumentChunk[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'studyai-data')
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'studyai-store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function createEmptyDb(): DatabaseState {
  return {
    users: [],
    sessions: [],
    tasks: [],
    plans: [],
    notes: [],
    lessons: [],
    enrollments: [],
    assessmentResults: [],
    chatHistory: [],
    documents: [],
    documentChunks: [],
  };
}

let memoryDb: DatabaseState | null = null;

function ensureDbLoaded(): DatabaseState {
  if (memoryDb) return memoryDb;
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      memoryDb = {
        ...createEmptyDb(),
        ...parsed,
      };
      return memoryDb;
    }
  } catch (err) {
    console.error('Failed to read existing store, initializing fresh state:', err);
  }
  memoryDb = createEmptyDb();
  return memoryDb;
}

function persistDb(): void {
  const db = ensureDbLoaded();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('Failed to persist store to disk:', err);
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + TOKEN_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;

  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) return null;
    return decoded.uid;
  } catch {
    return null;
  }
}

function sanitizeUser(user: StoredUser): UserAccount {
  return {
    id: user.id,
    profile: user.profile,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export const db = {
  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return ensureDbLoaded().users.find((u) => u.profile.email.toLowerCase() === normalized);
  },

  findUserById(userId: string): UserAccount | null {
    const found = ensureDbLoaded().users.find((u) => u.id === userId);
    return found ? sanitizeUser(found) : null;
  },

  createUser(password: string, profile: StudentProfile): UserAccount {
    const state = ensureDbLoaded();
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: createId('usr'),
      passwordHash: hashPassword(password),
      profile: {
        ...profile,
        email: profile.email.trim().toLowerCase(),
      },
      createdAt: now,
      updatedAt: now,
    };
    state.users.push(user);
    persistDb();
    return sanitizeUser(user);
  },

  updateProfile(userId: string, patch: Partial<Omit<StudentProfile, 'email'>>): UserAccount | null {
    const state = ensureDbLoaded();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return null;
    user.profile = {
      ...user.profile,
      ...patch,
      notifications: {
        ...user.profile.notifications,
        ...(patch.notifications ?? {}),
      },
    };
    user.updatedAt = new Date().toISOString();
    persistDb();
    return sanitizeUser(user);
  },

  // Study sessions
  listSessions(userId: string): StudySession[] {
    return ensureDbLoaded()
      .sessions.filter((s) => s.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  addSession(userId: string, data: Omit<StudySession, 'id' | 'userId' | 'createdAt'>): StudySession {
    const state = ensureDbLoaded();
    const session: StudySession = {
      ...data,
      id: createId('ses'),
      userId,
      createdAt: new Date().toISOString(),
    };
    state.sessions.push(session);
    persistDb();
    return session;
  },

  // Tasks
  listTasks(userId: string): StudyTask[] {
    return ensureDbLoaded()
      .tasks.filter((t) => t.userId === userId)
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : a.dueDate < b.dueDate ? -1 : a.createdAt < b.createdAt ? 1 : -1));
  },
  addTask(userId: string, data: Omit<StudyTask, 'id' | 'userId' | 'createdAt'>): StudyTask {
    const state = ensureDbLoaded();
    const task: StudyTask = {
      ...data,
      id: createId('tsk'),
      userId,
      createdAt: new Date().toISOString(),
    };
    state.tasks.push(task);
    persistDb();
    return task;
  },
  updateTask(userId: string, taskId: string, patch: Partial<StudyTask>): StudyTask | null {
    const state = ensureDbLoaded();
    const task = state.tasks.find((t) => t.id === taskId && t.userId === userId);
    if (!task) return null;
    if (typeof patch.title === 'string') task.title = patch.title;
    if (typeof patch.subject === 'string') task.subject = patch.subject;
    if (typeof patch.topic === 'string') task.topic = patch.topic;
    if (typeof patch.dueDate === 'string') task.dueDate = patch.dueDate;
    if (typeof patch.durationMinutes === 'number') task.durationMinutes = patch.durationMinutes;
    if (patch.priority) task.priority = patch.priority;
    if (patch.kind) task.kind = patch.kind;
    if (typeof patch.completed === 'boolean') {
      task.completed = patch.completed;
      task.completedAt = patch.completed ? new Date().toISOString() : undefined;
    }
    persistDb();
    return task;
  },
  deleteTask(userId: string, taskId: string): boolean {
    const state = ensureDbLoaded();
    const idx = state.tasks.findIndex((t) => t.id === taskId && t.userId === userId);
    if (idx === -1) return false;
    state.tasks.splice(idx, 1);
    persistDb();
    return true;
  },

  // Study plans
  listPlans(userId: string): StudyPlan[] {
    return ensureDbLoaded()
      .plans.filter((p) => p.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  addPlan(userId: string, data: Omit<StudyPlan, 'id' | 'userId' | 'createdAt'>): StudyPlan {
    const state = ensureDbLoaded();
    const plan: StudyPlan = {
      ...data,
      id: createId('pln'),
      userId,
      createdAt: new Date().toISOString(),
    };
    state.plans.push(plan);
    persistDb();
    return plan;
  },
  deletePlan(userId: string, planId: string): boolean {
    const state = ensureDbLoaded();
    const idx = state.plans.findIndex((p) => p.id === planId && p.userId === userId);
    if (idx === -1) return false;
    state.plans.splice(idx, 1);
    persistDb();
    return true;
  },

  // Notes
  listNotes(userId: string): NoteRecord[] {
    return ensureDbLoaded()
      .notes.filter((n) => n.userId === userId)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  },
  findNote(userId: string, noteId: string): NoteRecord | null {
    return ensureDbLoaded().notes.find((n) => n.id === noteId && n.userId === userId) ?? null;
  },
  addNote(userId: string, data: Omit<NoteRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): NoteRecord {
    const state = ensureDbLoaded();
    const now = new Date().toISOString();
    const note: NoteRecord = {
      ...data,
      id: createId('nte'),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    state.notes.push(note);
    persistDb();
    return note;
  },
  updateNote(userId: string, noteId: string, patch: Partial<NoteRecord>): NoteRecord | null {
    const state = ensureDbLoaded();
    const note = state.notes.find((n) => n.id === noteId && n.userId === userId);
    if (!note) return null;
    if (typeof patch.title === 'string') note.title = patch.title;
    if (typeof patch.subject === 'string') note.subject = patch.subject;
    if (typeof patch.description === 'string') note.description = patch.description;
    if (typeof patch.content === 'string') note.content = patch.content;
    if (patch.aiOutputs) {
      note.aiOutputs = {
        ...note.aiOutputs,
        ...patch.aiOutputs,
      };
    }
    note.updatedAt = new Date().toISOString();
    persistDb();
    return note;
  },
  deleteNote(userId: string, noteId: string): boolean {
    const state = ensureDbLoaded();
    const idx = state.notes.findIndex((n) => n.id === noteId && n.userId === userId);
    if (idx === -1) return false;
    state.notes.splice(idx, 1);
    persistDb();
    return true;
  },

  // Lessons
  listLessons(userId: string): LessonRecord[] {
    return ensureDbLoaded()
      .lessons.filter((l) => l.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },
  addLesson(userId: string, data: Omit<LessonRecord, 'id' | 'userId' | 'createdAt'>): LessonRecord {
    const state = ensureDbLoaded();
    const lesson: LessonRecord = {
      ...data,
      id: createId('lsn'),
      userId,
      createdAt: new Date().toISOString(),
    };
    state.lessons.push(lesson);
    persistDb();
    return lesson;
  },
  deleteLesson(userId: string, lessonId: string): boolean {
    const state = ensureDbLoaded();
    const idx = state.lessons.findIndex((l) => l.id === lessonId && l.userId === userId);
    if (idx === -1) return false;
    state.lessons.splice(idx, 1);
    persistDb();
    return true;
  },

  // Enrollments
  listEnrollments(userId: string): ProjectEnrollment[] {
    return ensureDbLoaded()
      .enrollments.filter((e) => e.userId === userId)
      .sort((a, b) => (a.enrolledAt < b.enrolledAt ? 1 : -1));
  },
  addEnrollment(userId: string, projectId: string): ProjectEnrollment {
    const state = ensureDbLoaded();
    const existing = state.enrollments.find((e) => e.userId === userId && e.projectId === projectId);
    if (existing) return existing;
    const enrollment: ProjectEnrollment = {
      id: createId('enr'),
      userId,
      projectId,
      status: 'enrolled',
      enrolledAt: new Date().toISOString(),
    };
    state.enrollments.push(enrollment);
    persistDb();
    return enrollment;
  },
  deleteEnrollment(userId: string, projectId: string): boolean {
    const state = ensureDbLoaded();
    const idx = state.enrollments.findIndex((e) => e.userId === userId && e.projectId === projectId);
    if (idx === -1) return false;
    state.enrollments.splice(idx, 1);
    persistDb();
    return true;
  },

  // Assessments
  listAssessmentResults(userId: string): AssessmentResult[] {
    return ensureDbLoaded()
      .assessmentResults.filter((r) => r.userId === userId)
      .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1));
  },
  addAssessmentResult(
    userId: string,
    data: Omit<AssessmentResult, 'id' | 'userId' | 'completedAt'>
  ): AssessmentResult {
    const state = ensureDbLoaded();
    const result: AssessmentResult = {
      ...data,
      id: createId('asr'),
      userId,
      completedAt: new Date().toISOString(),
    };
    state.assessmentResults.push(result);
    persistDb();
    return result;
  },

  // Chat History
  listChat(userId: string): ChatMessage[] {
    return ensureDbLoaded()
      .chatHistory.filter((m) => m.userId === userId)
      .sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
  },
  addChatMessage(
    userId: string,
    data: Omit<ChatMessage, 'id' | 'userId' | 'createdAt'>
  ): ChatMessage {
    const state = ensureDbLoaded();
    const msg: ChatMessage = {
      ...data,
      id: createId('msg'),
      userId,
      createdAt: new Date().toISOString(),
    };
    state.chatHistory.push(msg);
    persistDb();
    return msg;
  },
  clearChat(userId: string): void {
    const state = ensureDbLoaded();
    state.chatHistory = state.chatHistory.filter((m) => m.userId !== userId);
    persistDb();
  },

  // Documents & RAG chunks
  listDocuments(userId: string): DocumentRecord[] {
    return ensureDbLoaded()
      .documents.filter((d) => d.userId === userId)
      .sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
  },
  listDocumentChunks(userId: string): DocumentChunk[] {
    return ensureDbLoaded().documentChunks.filter((c) => c.userId === userId);
  },
  addDocumentWithChunks(
    userId: string,
    docData: Omit<DocumentRecord, 'id' | 'userId' | 'uploadedAt'>,
    chunks: Array<{ chunkIndex: number; text: string; embedding: number[]; tokenCount: number }>
  ): DocumentRecord {
    const state = ensureDbLoaded();
    const docId = createId('doc');
    const record: DocumentRecord = {
      ...docData,
      id: docId,
      userId,
      uploadedAt: new Date().toISOString(),
    };
    state.documents.push(record);
    for (const ch of chunks) {
      state.documentChunks.push({
        id: createId('chk'),
        documentId: docId,
        userId,
        documentName: record.name,
        chunkIndex: ch.chunkIndex,
        text: ch.text,
        embedding: ch.embedding,
        tokenCount: ch.tokenCount,
      });
    }
    persistDb();
    return record;
  },
  deleteDocument(userId: string, docId: string): boolean {
    const state = ensureDbLoaded();
    const idx = state.documents.findIndex((d) => d.id === docId && d.userId === userId);
    if (idx === -1) return false;
    state.documents.splice(idx, 1);
    state.documentChunks = state.documentChunks.filter(
      (c) => !(c.userId === userId && c.documentId === docId)
    );
    persistDb();
    return true;
  },
};

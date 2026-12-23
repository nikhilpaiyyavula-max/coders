export type ThemeMode = 'dark' | 'light';

export type ExplanationStyle = 'simple' | 'detailed' | 'exam' | 'step-by-step';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export type QuestionType = 'mcq' | 'true_false' | 'short_answer';

export interface NotificationPrefs {
  dailyReminder: boolean;
  assessmentAlerts: boolean;
  studyStreakNudges: boolean;
}

export interface StudentProfile {
  name: string;
  email: string;
  educationLevel: string;
  degree: string;
  branch: string;
  semester: string;
  subjects: string[];
  learningGoals: string;
  dailyGoalHours: number;
  theme: ThemeMode;
  notifications: NotificationPrefs;
}

export interface UserAccount {
  id: string;
  profile: StudentProfile;
  createdAt: string;
  updatedAt: string;
}

export interface StudySession {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  minutes: number;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface StudyTask {
  id: string;
  userId: string;
  planId?: string;
  title: string;
  subject: string;
  topic: string;
  dueDate: string; // YYYY-MM-DD
  durationMinutes: number;
  priority: 'high' | 'medium' | 'low';
  kind: 'study' | 'revision' | 'practice' | 'break';
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface StudyPlanDay {
  day: string;
  date: string;
  focus: string;
  blocks: Array<{
    time: string;
    subject: string;
    topic: string;
    durationMinutes: number;
    kind: 'study' | 'revision' | 'practice' | 'break';
    notes: string;
  }>;
}

export interface StudyPlan {
  id: string;
  userId: string;
  title: string;
  subjects: string[];
  examDate: string;
  dailyHours: number;
  difficulty: DifficultyLevel;
  goals: string;
  timeAllocation: Array<{ subject: string; hoursPerWeek: number; percentage: number }>;
  priorities: Array<{ topic: string; subject: string; priority: 'high' | 'medium' | 'low'; reason: string }>;
  breakRecommendations: string[];
  dailyTimetable: StudyPlanDay[];
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  userId: string;
  title: string;
  subject: string;
  description: string;
  content: string;
  aiOutputs?: {
    summary?: string;
    definitions?: string;
    keyPoints?: string;
    quizQuestions?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LessonRecord {
  id: string;
  userId: string;
  courseId?: string;
  subject: string;
  topic: string;
  title: string;
  difficulty: DifficultyLevel;
  summary: string;
  structuredContent: string;
  definitions: Array<{ term: string; definition: string }>;
  examples: string[];
  keyPoints: string[];
  importantQuestions: string[];
  examNotes: string;
  createdAt: string;
}

export interface CourseItem {
  id: string;
  title: string;
  subject: string;
  level: DifficultyLevel;
  durationWeeks: number;
  imageUrl?: string;
  overview: string;
  modules: Array<{
    title: string;
    topics: string[];
  }>;
}

export interface ProjectItem {
  id: string;
  title: string;
  category:
    | 'Artificial Intelligence'
    | 'Machine Learning'
    | 'Generative AI'
    | 'Robotics'
    | 'Web Development'
    | 'Data Science'
    | 'Computer Science';
  difficulty: DifficultyLevel;
  durationWeeks: number;
  summary: string;
  problemStatement: string;
  learningObjectives: [string, string, string, string, string];
  requiredSkills: string[];
  technologies: string[];
  expectedOutcomes: string[];
  imageUrl?: string;
}

export interface ProjectEnrollment {
  id: string;
  userId: string;
  projectId: string;
  status: 'enrolled' | 'in_progress' | 'completed';
  enrolledAt: string;
}

export interface AssessmentQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  topic: string;
}

export interface AssessmentDraft {
  id: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  durationMinutes: number;
  questions: AssessmentQuestion[];
  createdAt: string;
}

export interface GradedQuestionResult {
  questionId: string;
  prompt: string;
  type: QuestionType;
  topic: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  scoreEarned: number; // 0 to 1
  feedback: string;
  explanation: string;
  evaluationMethod: 'deterministic' | 'ai_assisted';
}

export interface AssessmentResult {
  id: string;
  userId: string;
  assessmentId: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  totalQuestions: number;
  earnedPoints: number;
  percentage: number;
  durationSeconds: number;
  aiAssistedCount: number;
  breakdown: GradedQuestionResult[];
  performanceFeedback: string;
  completedAt: string;
}

export interface SourceCitation {
  documentId: string;
  documentName: string;
  chunkIndex: number;
  snippet: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  style?: ExplanationStyle;
  subject?: string;
  usedRag?: boolean;
  sources?: SourceCitation[];
  createdAt: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  userId: string;
  documentName: string;
  chunkIndex: number;
  text: string;
  embedding: number[];
  tokenCount: number;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  subject: string;
  chunkCount: number;
  embeddingModel: string;
  status: 'indexed' | 'keyword_only';
  statusNote: string;
  uploadedAt: string;
}

export interface DashboardActivity {
  id: string;
  type: 'note' | 'task' | 'lesson' | 'assessment' | 'document' | 'session' | 'project';
  title: string;
  subtitle: string;
  timestamp: string;
}

export interface AnalyticsData {
  totalStudyHours: number;
  dailyGoalHours: number;
  todayStudyMinutes: number;
  completedLessons: number;
  completedTasks: number;
  totalTasks: number;
  averageScore: number | null;
  accuracyPercent: number | null;
  learningStreakDays: number;
  weeklyHours: Array<{ day: string; date: string; hours: number }>;
  monthlyActivity: Array<{ week: string; hours: number; tasksCompleted: number; assessments: number }>;
  subjectPerformance: Array<{ subject: string; avgScore: number; studyHours: number; assessments: number; taskRate: number }>;
  topicStrengths: Array<{ topic: string; subject: string; accuracy: number; attempts: number }>;
  topicWeaknesses: Array<{ topic: string; subject: string; accuracy: number; attempts: number }>;
  consistencyDays: number;
  recommendedTopics: string[];
  recentActivities: DashboardActivity[];
}

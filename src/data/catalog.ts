import type { CourseItem, ProjectItem } from '../types/studyai';
import courseAiMlImg from '../assets/images/course_ai_ml_1797927262067.jpg';
import courseRoboticsImg from '../assets/images/course_robotics_systems_1797927263118.jpg';
import courseDataWebImg from '../assets/images/course_data_web_1797927263418.jpg';

export const SUBJECT_OPTIONS: string[] = [
  'Data Structures & Algorithms',
  'Operating Systems',
  'Artificial Intelligence',
  'Database Management Systems',
  'Computer Networks',
  'Machine Learning',
  'Generative AI',
  'Web Development',
  'Data Science',
  'Computer Architecture',
  'Software Engineering',
  'Robotics',
];

export const SAMPLE_COURSES: CourseItem[] = [
  {
    id: 'crs_dsa',
    title: 'Data Structures & Algorithmic Thinking',
    subject: 'Data Structures & Algorithms',
    level: 'intermediate',
    durationWeeks: 8,
    imageUrl: courseDataWebImg,
    overview:
      'Master linear and non-linear structures, asymptotic analysis, graph traversals, greedy strategies, and dynamic programming patterns for exams and technical interviews.',
    modules: [
      {
        title: 'Complexity & Core Structures',
        topics: ['Big-O & Recurrence Relations', 'Arrays, Linked Lists & Hashing', 'Stacks & Queues'],
      },
      {
        title: 'Trees & Priority Queues',
        topics: ['Binary Trees & Traversals', 'AVL & Red-Black Trees', 'Binary Heaps & Trie'],
      },
      {
        title: 'Graphs & Optimization',
        topics: ['BFS, DFS & Topological Sort', 'Dijkstra & Minimum Spanning Trees', 'Dynamic Programming'],
      },
    ],
  },
  {
    id: 'crs_os',
    title: 'Operating Systems Fundamentals',
    subject: 'Operating Systems',
    level: 'intermediate',
    durationWeeks: 6,
    imageUrl: courseRoboticsImg,
    overview:
      'Understand how modern kernels manage processes, threads, CPU scheduling, synchronization primitives, deadlocks, virtual memory, and file systems.',
    modules: [
      {
        title: 'Processes & Scheduling',
        topics: ['Process Lifecycle & PCBs', 'Multithreading Models', 'CPU Scheduling Algorithms'],
      },
      {
        title: 'Concurrency & Deadlocks',
        topics: ['Mutexes, Semaphores & Monitors', 'Coffman Deadlock Conditions', "Banker's Algorithm"],
      },
      {
        title: 'Memory & Storage',
        topics: ['Paging, Segmentation & TLB', 'Page Replacement Policies', 'File Allocation & Disk Scheduling'],
      },
    ],
  },
  {
    id: 'crs_ml',
    title: 'Applied Machine Learning',
    subject: 'Machine Learning',
    level: 'intermediate',
    durationWeeks: 8,
    imageUrl: courseAiMlImg,
    overview:
      'Build intuition and mathematical fluency across supervised learning, regularization, ensemble methods, clustering, dimensionality reduction, and rigorous evaluation.',
    modules: [
      {
        title: 'Supervised Foundations',
        topics: ['Linear & Logistic Regression', 'Bias-Variance Tradeoff', 'Regularization (L1/L2)'],
      },
      {
        title: 'Trees & Neural Networks',
        topics: ['Decision Trees & Random Forests', 'Gradient Boosting', 'Backpropagation & Optimization'],
      },
      {
        title: 'Unsupervised & Evaluation',
        topics: ['K-Means & Hierarchical Clustering', 'PCA', 'ROC-AUC, Precision & Recall'],
      },
    ],
  },
  {
    id: 'crs_dbms',
    title: 'Database Systems & SQL Design',
    subject: 'Database Management Systems',
    level: 'beginner',
    durationWeeks: 6,
    imageUrl: courseDataWebImg,
    overview:
      'Design normalized relational schemas, write analytical SQL queries, understand B+ tree indexing, and guarantee reliability through ACID transactions and isolation levels.',
    modules: [
      {
        title: 'Modeling & SQL',
        topics: ['ER Diagrams to Relational Schema', 'Joins, Subqueries & Window Functions', 'Normalization (1NF–BCNF)'],
      },
      {
        title: 'Storage & Query Engines',
        topics: ['B+ Tree & Hash Indexing', 'Query Execution Plans', 'Cost-Based Optimization'],
      },
      {
        title: 'Transactions & Concurrency',
        topics: ['ACID Properties', 'Two-Phase Locking', 'Write-Ahead Logging & Recovery'],
      },
    ],
  },
  {
    id: 'crs_genai',
    title: 'Generative AI & RAG Engineering',
    subject: 'Generative AI',
    level: 'advanced',
    durationWeeks: 6,
    imageUrl: courseAiMlImg,
    overview:
      'Explore transformer architectures, prompt engineering, dense vector embeddings, chunking strategies, hybrid retrieval-augmented generation, and hallucination mitigation.',
    modules: [
      {
        title: 'Transformers & Decoding',
        topics: ['Self-Attention & Multi-Head Attention', 'Tokenization & Embeddings', 'Temperature & Sampling'],
      },
      {
        title: 'Retrieval-Augmented Generation',
        topics: ['Chunking with Overlap', 'Cosine Similarity & Hybrid Search', 'Grounded Citation Prompting'],
      },
      {
        title: 'Evaluation & Safety',
        topics: ['Faithfulness & Retrieval Recall', 'Structured JSON Outputs', 'Latency & Cost Controls'],
      },
    ],
  },
  {
    id: 'crs_robotics',
    title: 'Robotics Perception & Control',
    subject: 'Robotics',
    level: 'advanced',
    durationWeeks: 7,
    imageUrl: courseRoboticsImg,
    overview:
      'Study rigid-body kinematics, PID control loops, sensor fusion with Kalman filters, localization, and autonomous path planning for mobile robotic systems.',
    modules: [
      {
        title: 'Kinematics & Actuation',
        topics: ['Coordinate Transforms', 'Forward & Inverse Kinematics', 'Differential Drive Models'],
      },
      {
        title: 'Control & Estimation',
        topics: ['PID Controllers', 'State-Space Modeling', 'Kalman Filter Sensor Fusion'],
      },
      {
        title: 'Planning & Navigation',
        topics: ['A* & RRT Path Planning', 'Occupancy Grid Mapping', 'SLAM Fundamentals'],
      },
    ],
  },
];

export const SAMPLE_PROJECTS: ProjectItem[] = [
  {
    id: 'prj_ai_tutor',
    title: 'Citation-Backed Academic Q&A Engine',
    category: 'Artificial Intelligence',
    difficulty: 'intermediate',
    durationWeeks: 4,
    summary:
      'Build a study assistant that answers syllabus questions strictly from uploaded lecture PDFs and highlights exact paragraph citations.',
    problemStatement:
      'Generic chatbots frequently hallucinate textbook definitions and formulas. Students need a grounded Q&A pipeline that retrieves verifiable passages from their own coursework before answering.',
    learningObjectives: [
      'Design a clean document ingestion and overlapping text-chunking pipeline.',
      'Generate dense embeddings and compare cosine similarity against lexical BM25 scoring.',
      'Engineer citation-grounded prompts that abstain when evidence is missing.',
      'Evaluate answer faithfulness and top-k retrieval recall on a labeled quiz set.',
      'Deploy an accessible web interface with transparent source previews.',
    ],
    requiredSkills: ['TypeScript or Python', 'REST APIs', 'Information Retrieval', 'Prompt Engineering'],
    technologies: ['React', 'Node.js', 'Vector Embeddings', 'PDF Parsing'],
    expectedOutcomes: [
      'Working PDF/Markdown uploader and chunk inspector',
      'Hybrid retrieval endpoint returning ranked citations',
      'Evaluation report comparing vector vs lexical recall',
    ],
    imageUrl: courseAiMlImg,
  },
  {
    id: 'prj_ml_churn',
    title: 'Student Dropout Risk Predictor',
    category: 'Machine Learning',
    difficulty: 'intermediate',
    durationWeeks: 5,
    summary:
      'Train and calibrate interpretable classifiers on anonymized academic engagement logs to flag at-risk learners early in the semester.',
    problemStatement:
      'Academic advisors often discover struggling students only after midterm failures. Early warning models built on attendance, quiz cadence, and submission trends enable proactive mentoring.',
    learningObjectives: [
      'Clean and explore imbalanced tabular educational datasets responsibly.',
      'Prevent data leakage using stratified temporal cross-validation splits.',
      'Compare Logistic Regression, Random Forests, and Gradient Boosted Trees.',
      'Interpret global and per-student predictions with SHAP feature attributions.',
      'Report precision-recall tradeoffs and probability calibration metrics.',
    ],
    requiredSkills: ['Statistics', 'Supervised Learning', 'Feature Engineering', 'Model Evaluation'],
    technologies: ['Python', 'scikit-learn', 'Pandas', 'SHAP'],
    expectedOutcomes: [
      'Reproducible preprocessing and training notebook',
      'Calibrated risk model with PR-AUC benchmark table',
      'Ethical fairness audit across student cohorts',
    ],
    imageUrl: courseAiMlImg,
  },
  {
    id: 'prj_genai_notes',
    title: 'Lecture-to-Flashcard Study Synthesizer',
    category: 'Generative AI',
    difficulty: 'beginner',
    durationWeeks: 3,
    summary:
      'Transform long lecture transcripts and slide decks into concise Markdown revision notes, key-term glossaries, and spaced-repetition flashcards.',
    problemStatement:
      'Manually converting multi-hour recorded lectures into crisp exam prep materials is slow and inconsistent across courses.',
    learningObjectives: [
      'Segment long academic texts to stay comfortably within model context budgets.',
      'Use strict JSON schema outputs to produce reliable structured flashcards.',
      'Validate generated summaries against source facts to catch omissions.',
      'Build an interactive flip-card review flow with confidence tagging.',
      'Export notes and flashcards cleanly to Markdown and CSV formats.',
    ],
    requiredSkills: ['Structured Prompting', 'JSON Validation', 'Frontend State'],
    technologies: ['React', 'TypeScript', 'Zod', 'Gemini API'],
    expectedOutcomes: [
      'End-to-end transcript parser and note synthesizer',
      'Schema-validated flashcard export pipeline',
      'Interactive review session tracker',
    ],
    imageUrl: courseAiMlImg,
  },
  {
    id: 'prj_robotics_nav',
    title: 'Autonomous Maze-Solving Path Planner',
    category: 'Robotics',
    difficulty: 'advanced',
    durationWeeks: 6,
    summary:
      'Simulate a differential-drive robot mapping an unknown grid environment using A* search, dynamic obstacle avoidance, and PID trajectory tracking.',
    problemStatement:
      'Real mobile robots operate under noisy odometry and changing obstacles, requiring tight integration between discrete path planners and continuous controllers.',
    learningObjectives: [
      'Model differential-drive kinematics with discrete time integration.',
      'Implement A* and D* Lite graph search on 2D occupancy grids.',
      'Tune PID steering and velocity controllers for smooth waypoint tracking.',
      'Inject sensor noise to test localization robustness and recovery behaviors.',
      'Visualize planned paths, explored frontier nodes, and tracking error live.',
    ],
    requiredSkills: ['Linear Algebra', 'Graph Algorithms', 'Control Theory'],
    technologies: ['Python or TypeScript', 'HTML5 Canvas', 'A* Search', 'PID Control'],
    expectedOutcomes: [
      'Interactive 2D simulation sandbox with dynamic walls',
      'Side-by-side comparison of Dijkstra, A*, and RRT paths',
      'Controller tuning log showing overshoot and settling time',
    ],
    imageUrl: courseRoboticsImg,
  },
  {
    id: 'prj_web_collab',
    title: 'Accessible Campus Study Room Scheduler',
    category: 'Web Development',
    difficulty: 'beginner',
    durationWeeks: 4,
    summary:
      'Develop a responsive full-stack room booking platform with conflict detection, role-based approvals, and keyboard-first calendar navigation.',
    problemStatement:
      'Library and lab study rooms are frequently double-booked or left unused due to fragmented spreadsheets and non-accessible booking forms.',
    learningObjectives: [
      'Design normalized tables and atomic overlap checks for time-slot bookings.',
      'Implement secure cookie-based authentication and role authorization.',
      'Build responsive, WCAG-compliant forms and week-grid views.',
      'Validate payloads server-side and handle concurrent booking conflicts gracefully.',
      'Write automated unit tests covering boundary time-interval collisions.',
    ],
    requiredSkills: ['HTML/CSS/Tailwind', 'React', 'Express APIs', 'Database Modeling'],
    technologies: ['React', 'Tailwind CSS', 'Express', 'PostgreSQL / JSON Store'],
    expectedOutcomes: [
      'Conflict-free booking API with clear HTTP 409 errors',
      'Responsive desktop and mobile calendar interface',
      'Unit test suite for interval overlap detection',
    ],
    imageUrl: courseDataWebImg,
  },
  {
    id: 'prj_ds_dashboard',
    title: 'Open Transit Delay Analytics Pipeline',
    category: 'Data Science',
    difficulty: 'intermediate',
    durationWeeks: 5,
    summary:
      'Ingest public bus and metro timetable feeds, compute punctuality KPIs across corridors, and uncover weather-driven delay hotspots.',
    problemStatement:
      'Commuters and campus planners lack transparent, corridor-level visibility into recurring transit delays and peak-hour bottlenecks.',
    learningObjectives: [
      'Build an automated ETL pipeline handling missing timestamps and timezone drift.',
      'Engineer rolling delay aggregates and corridor reliability indices.',
      'Perform hypothesis testing to quantify weather and rush-hour impact.',
      'Design clear, color-blind-safe time-series and heatmap visualizations.',
      'Publish an executive summary translating findings into scheduling tweaks.',
    ],
    requiredSkills: ['SQL & Aggregations', 'Exploratory Data Analysis', 'Data Visualization'],
    technologies: ['Python', 'SQL', 'Recharts', 'Jupyter'],
    expectedOutcomes: [
      'Cleaned dataset with documented data quality checks',
      'Interactive delay explorer highlighting peak routes',
      'Concise policy brief with quantified recommendations',
    ],
    imageUrl: courseDataWebImg,
  },
  {
    id: 'prj_cs_kvstore',
    title: 'Log-Structured Key-Value Storage Engine',
    category: 'Computer Science',
    difficulty: 'advanced',
    durationWeeks: 6,
    summary:
      'Implement a crash-safe persistent key-value store from scratch using append-only write-ahead logs, in-memory memtables, and periodic compaction.',
    problemStatement:
      'High-level databases abstract away how durability, indexing, and disk compaction actually work. Building a miniature engine solidifies systems fundamentals.',
    learningObjectives: [
      'Implement an append-only write-ahead log with checksum verification.',
      'Design a sorted memtable flushing immutable SSTable segments to disk.',
      'Add a compact sparse index and Bloom filter to speed up point lookups.',
      'Handle tombstones and background segment compaction without losing deletes.',
      'Benchmark read/write throughput and simulate mid-write crash recovery.',
    ],
    requiredSkills: ['Data Structures', 'File I/O', 'Systems Programming', 'Testing'],
    technologies: ['Node.js or Rust/Go', 'Binary Buffers', 'Bloom Filters', 'Automated Tests'],
    expectedOutcomes: [
      'CLI and library exposing get, put, delete, and compact',
      'Crash-recovery test suite validating zero committed data loss',
      'Throughput vs latency benchmark report across workloads',
    ],
    imageUrl: courseRoboticsImg,
  },
];

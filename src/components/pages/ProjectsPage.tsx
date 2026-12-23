import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, CheckCircle2, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiFetch } from '../../services/api';
import { SAMPLE_PROJECTS } from '../../data/catalog';
import type { ProjectEnrollment, ProjectItem } from '../../types/studyai';
import { Button, MediaCardImage, PageHeader, Surface, inputClass } from '../ui/Primitives';

const CATEGORIES = [
  'All',
  'Artificial Intelligence',
  'Machine Learning',
  'Generative AI',
  'Robotics',
  'Web Development',
  'Data Science',
  'Computer Science',
] as const;

export function ProjectsPage() {
  const { notify, bumpDashboard } = useApp();
  const [enrollments, setEnrollments] = useState<ProjectEnrollment[]>([]);
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string>(SAMPLE_PROJECTS[0].id);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadEnrollments = useCallback(async () => {
    try {
      const res = await apiFetch<{ enrollments: ProjectEnrollment[] }>('/api/enrollments');
      setEnrollments(res.enrollments);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    void loadEnrollments();
  }, [loadEnrollments]);

  const enrolledSet = new Set(enrollments.map((e) => e.projectId));

  const toggleEnroll = async (project: ProjectItem) => {
    setBusyId(project.id);
    try {
      if (enrolledSet.has(project.id)) {
        await apiFetch(`/api/enrollments/${project.id}`, { method: 'DELETE' });
        setEnrollments((prev) => prev.filter((e) => e.projectId !== project.id));
        notify(`Unenrolled from "${project.title}".`, 'info');
      } else {
        const res = await apiFetch<{ enrollment: ProjectEnrollment }>('/api/enrollments', {
          method: 'POST',
          body: JSON.stringify({ projectId: project.id }),
        });
        setEnrollments((prev) => [res.enrollment, ...prev]);
        notify(`Enrolled in "${project.title}".`, 'success');
      }
      bumpDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update enrollment.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = SAMPLE_PROJECTS.filter((p) => {
    const matchCat = category === 'All' || p.category === category;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.summary.toLowerCase().includes(q) ||
      p.technologies.some((t) => t.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Practical Learning"
        description="Curated sample project briefs spanning AI, Machine Learning, Generative AI, Robotics, Web Development, Data Science, and Computer Science. Enrollments are saved to your account."
      />

      {/* Search & Category Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={category === cat}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-violet-600 border-violet-600 text-white dark:bg-violet-500 dark:border-violet-500 dark:text-slate-950 font-semibold'
                  : 'bg-white dark:bg-[#0D1426] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or stack..."
            aria-label="Search projects"
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Showing {filtered.length} sample project{filtered.length === 1 ? '' : 's'} · {enrollments.length} enrolled
      </p>

      <div className="space-y-4">
        {filtered.map((project) => {
          const isExpanded = expandedId === project.id;
          const isEnrolled = enrolledSet.has(project.id);
          return (
            <Surface key={project.id} className="overflow-hidden">
              <div className="p-5 sm:p-6 flex flex-col lg:flex-row gap-5">
                {project.imageUrl && (
                  <div className="lg:w-52 shrink-0 rounded-lg overflow-hidden">
                    <MediaCardImage
                      src={project.imageUrl}
                      alt={project.title}
                      fallbackTitle={project.title}
                      className="w-full h-36 lg:h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {project.category} · <span className="capitalize">{project.difficulty}</span> · {project.durationWeeks} weeks
                        {isEnrolled && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            {' '}· Enrolled
                          </span>
                        )}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
                        {project.title}
                      </h2>
                    </div>
                    <Button
                      variant={isEnrolled ? 'secondary' : 'primary'}
                      size="sm"
                      loading={busyId === project.id}
                      onClick={() => void toggleEnroll(project)}
                    >
                      {isEnrolled ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                          Enrolled
                        </>
                      ) : (
                        'Enroll'
                      )}
                    </Button>
                  </div>

                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {project.summary}
                  </p>
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                    Stack: {project.technologies.join(' · ')}
                  </p>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? '' : project.id)}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    {isExpanded ? (
                      <>
                        Hide details & 5 learning objectives
                        <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        View problem statement & 5 learning objectives
                        <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="px-5 sm:px-6 pb-6 pt-5 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-slate-50/60 dark:bg-[#090F1E]/60">
                  <div className="lg:col-span-7 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Problem statement
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {project.problemStatement}
                      </p>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Five learning objectives
                      </h3>
                      <ol className="mt-2 space-y-1.5 list-decimal ml-5 text-sm text-slate-700 dark:text-slate-300">
                        {project.learningObjectives.map((obj, idx) => (
                          <li key={idx}>{obj}</li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Required skills
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {project.requiredSkills.join(' · ')}
                      </p>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Expected outcomes
                      </h3>
                      <ul className="mt-1.5 list-disc ml-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                        {project.expectedOutcomes.map((out, i) => (
                          <li key={i}>{out}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </Surface>
          );
        })}
      </div>
    </div>
  );
}

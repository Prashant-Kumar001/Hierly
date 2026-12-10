import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Check, Plus, X } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { rtkErr, useCreateJobMutation, useJobForEditQuery, useUpdateJobMutation } from '../../api/rtk';
import ChipsInput from '../../components/ChipsInput';
import { Button, ErrorState, Input, PageHeader, Select, Skeleton, Textarea } from '../../components/ui';
import { CATEGORIES, EXPERIENCE_LEVELS, JOB_TYPES, WORK_MODES } from '../../utils/constants';
import { toInputDate } from '../../utils/format';

const STEPS = ['Basics', 'Details', 'Compensation', 'Review'];
const blank = { title: '', category: '', location: '', workMode: 'Onsite', jobType: 'Full-time', experienceLevel: 'Fresher', openings: 1, deadline: '', description: '', responsibilities: [''], requirements: [''], benefits: [''], skills: [], screeningQuestions: [], salaryMin: '', salaryMax: '', currency: 'INR' };

const ListEditor = ({ label, items, onChange, placeholder }) => (
  <div>
    <span className="mb-1 block text-sm font-medium">{label}</span>
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex gap-2">
          <input className="input" value={it} placeholder={placeholder} onChange={(e) => onChange(items.map((x, n) => (n === i ? e.target.value : x)))} aria-label={`${label} ${i + 1}`} />
          {items.length > 1 && <button type="button" onClick={() => onChange(items.filter((_, n) => n !== i))} className="rounded-md p-2 text-muted hover:text-rose-600" aria-label="Remove line"><X className="h-4 w-4" /></button>}
        </div>))}
    </div>
    <button type="button" onClick={() => onChange([...items, ''])} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" />Add line</button>
  </div>
);

export default function JobForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const editing = !!id;
  const [step, setStep] = useState(0);
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState('');
  const eq = useJobForEditQuery(id, { skip: !editing });
  const existing = { data: eq.data, loading: eq.isLoading, error: eq.error ? rtkErr(eq.error) : null, reload: eq.refetch };
  const [createJob] = useCreateJobMutation();
  const [updateJob] = useUpdateJobMutation();

  useEffect(() => {
    const j = existing.data?.job;
    if (!j) return;
    setF({ ...blank, ...j, screeningQuestions: j.screeningQuestions || [], category: j.category || '', deadline: toInputDate(j.deadline), salaryMin: j.salaryRange?.min ?? '', salaryMax: j.salaryRange?.max ?? '', currency: j.salaryRange?.currency || 'INR',
      responsibilities: j.responsibilities?.length ? j.responsibilities : [''], requirements: j.requirements?.length ? j.requirements : [''], benefits: j.benefits?.length ? j.benefits : [''] });
  }, [existing.data]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const clean = (a) => a.map((x) => x.trim()).filter(Boolean);

  const stepError = (s) => {
    if (s === 0 && (f.title.trim().length < 3 || f.location.trim().length < 2 || !f.deadline)) return 'Add a title, location and application deadline.';
    if (s === 1 && f.description.trim().length < 30) return 'Description should be at least 30 characters.';
    if (s === 2 && f.salaryMin !== '' && f.salaryMax !== '' && +f.salaryMax < +f.salaryMin) return 'Maximum salary must be at least the minimum.';
    return null;
  };
  const next = () => { const e = stepError(step); if (e) return toast.error(e); setStep(step + 1); };

  const payload = (status) => ({
    title: f.title.trim(), category: f.category || undefined, location: f.location.trim(), workMode: f.workMode, jobType: f.jobType, experienceLevel: f.experienceLevel,
    openings: +f.openings || 1, deadline: f.deadline, description: f.description.trim(), skills: f.skills,
    responsibilities: clean(f.responsibilities), requirements: clean(f.requirements), benefits: clean(f.benefits),
    screeningQuestions: f.screeningQuestions.filter((q) => q.question.trim()).map((q) => ({ question: q.question.trim(), required: !!q.required })),
    salaryRange: { min: f.salaryMin === '' ? undefined : +f.salaryMin, max: f.salaryMax === '' ? undefined : +f.salaryMax, currency: f.currency }, status,
  });

  const save = async (status) => {
    if (status !== 'draft') for (let s = 0; s < 3; s++) { const e = stepError(s); if (e) { setStep(s); return toast.error(e); } }
    else if (f.title.trim().length < 3 || f.description.trim().length < 30 || !f.location.trim() || !f.deadline) return toast.error('A draft needs at least a title, location, deadline and a 30+ character description.');
    setBusy(status);
    try {
      if (editing) await updateJob({ id, ...payload(status) }).unwrap(); else await createJob(payload(status)).unwrap();
      toast.success(status === 'draft' ? 'Draft saved' : 'Job published');
      nav('/recruiter/jobs');
    } catch (e) { toast.error(rtkErr(e)); } finally { setBusy(''); }
  };

  if (editing && existing.loading) return <Skeleton className="mx-auto h-96 max-w-3xl" />;
  if (existing.error) return <ErrorState message={existing.error} onRetry={existing.reload} />;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={editing ? 'Edit job' : 'Post a job'} />
      <ol className="mb-6 flex" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center">
            <button type="button" onClick={() => (i < step ? setStep(i) : null)} className="flex items-center gap-2 text-sm font-semibold" aria-current={i === step ? 'step' : undefined}>
              <span className={clsx('flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs', i < step ? 'border-brand bg-brand text-brand-ink' : i === step ? 'border-brand text-brand' : 'border-line text-muted')}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className={clsx('hidden sm:inline', i === step ? 'text-ink' : 'text-muted')}>{s}</span>
            </button>
            {i < STEPS.length - 1 && <span className={clsx('mx-3 h-0.5 flex-1', i < step ? 'bg-brand' : 'bg-line')} />}
          </li>))}
      </ol>

      <div className="card space-y-5 p-6">
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input className="sm:col-span-2" label="Job title" required value={f.title} onChange={set('title')} placeholder="e.g. Senior React Developer" />
            <Select label="Category" placeholder="Select a category" options={CATEGORIES} value={f.category} onChange={set('category')} />
            <Input label="Location" required value={f.location} onChange={set('location')} placeholder="City, State" />
            <Select label="Work mode" options={WORK_MODES} value={f.workMode} onChange={set('workMode')} />
            <Select label="Job type" options={JOB_TYPES} value={f.jobType} onChange={set('jobType')} />
            <Select label="Experience" options={EXPERIENCE_LEVELS} value={f.experienceLevel} onChange={set('experienceLevel')} />
            <Input label="Openings" type="number" min="1" value={f.openings} onChange={set('openings')} />
            <Input className="sm:col-span-2" label="Application deadline" type="date" required min={toInputDate(new Date())} value={f.deadline} onChange={set('deadline')} hint="The job closes automatically after this date." />
          </div>
        )}
        {step === 1 && (
          <>
            <Textarea label="Description" rows={8} value={f.description} onChange={set('description')} maxLength={10000} placeholder="What will this person do, and why does it matter?" hint={`${f.description.trim().length} characters (minimum 30)`} />
            <ChipsInput label="Skills" value={f.skills} onChange={(skills) => setF({ ...f, skills })} max={20} placeholder="React, Node.js…" />
            <ListEditor label="Responsibilities" items={f.responsibilities} onChange={(responsibilities) => setF({ ...f, responsibilities })} />
            <ListEditor label="Requirements" items={f.requirements} onChange={(requirements) => setF({ ...f, requirements })} />
            <div>
              <span className="mb-1 block text-sm font-medium">Screening questions <span className="font-normal text-muted">(optional, up to 5)</span></span>
              <div className="space-y-2">
                {f.screeningQuestions.map((q, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input className="input" value={q.question} maxLength={200} placeholder="e.g. Are you able to relocate?" aria-label={`Question ${i + 1}`}
                      onChange={(e) => setF({ ...f, screeningQuestions: f.screeningQuestions.map((x, n) => (n === i ? { ...x, question: e.target.value } : x)) })} />
                    <label className="flex shrink-0 items-center gap-1.5 text-xs"><input type="checkbox" checked={!!q.required} onChange={(e) => setF({ ...f, screeningQuestions: f.screeningQuestions.map((x, n) => (n === i ? { ...x, required: e.target.checked } : x)) })} />Required</label>
                    <button type="button" onClick={() => setF({ ...f, screeningQuestions: f.screeningQuestions.filter((_, n) => n !== i) })} className="rounded-md p-2 text-muted hover:text-rose-600" aria-label="Remove question"><X className="h-4 w-4" /></button>
                  </div>))}
              </div>
              {f.screeningQuestions.length < 5 && <button type="button" onClick={() => setF({ ...f, screeningQuestions: [...f.screeningQuestions, { question: '', required: false }] })} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" />Add question</button>}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Select label="Currency" options={['INR', 'USD', 'EUR', 'GBP']} value={f.currency} onChange={set('currency')} />
              <Input label="Minimum (per year)" type="number" min="0" value={f.salaryMin} onChange={set('salaryMin')} />
              <Input label="Maximum (per year)" type="number" min="0" value={f.salaryMax} onChange={set('salaryMax')} />
            </div>
            <ListEditor label="Benefits" items={f.benefits} onChange={(benefits) => setF({ ...f, benefits })} />
          </>
        )}
        {step === 3 && (
          <div className="space-y-3 text-sm">
            <h2 className="text-xl font-bold">{f.title}</h2>
            <p className="text-muted">{f.location} · {f.workMode} · {f.jobType} · {f.experienceLevel} · {f.openings} opening{+f.openings > 1 ? 's' : ''}</p>
            <p className="text-muted">Salary: {f.salaryMin || f.salaryMax ? `${f.currency} ${f.salaryMin || '-'} to ${f.salaryMax || '-'}` : 'Not disclosed'} · Closes {f.deadline}</p>
            <div className="flex flex-wrap gap-1.5">{f.skills.map((s) => <span key={s} className="chip">{s}</span>)}</div>
            <p className="whitespace-pre-line rounded-lg bg-canvas p-4">{f.description}</p>
            <p className="text-muted">Published jobs appear in search immediately. Save as a draft to keep editing privately.</p>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
        <div className="flex gap-2">
          <Button variant="outline" loading={busy === 'draft'} onClick={() => save('draft')}>Save draft</Button>
          {step < 3 ? <Button onClick={next}>Continue</Button> : <Button loading={busy === 'active'} onClick={() => save('active')}>{editing ? 'Save and publish' : 'Publish job'}</Button>}
        </div>
      </div>
    </div>
  );
}

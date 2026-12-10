import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Download, FileText, KanbanSquare, Mail, MessageSquare, Rows3, StickyNote, Users } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { rtkErr, useApplicantsQuery, useBulkStatusMutation, useMarkViewedMutation, useSaveNotesMutation, useSendMessageMutation, useSetApplicationStatusMutation } from '../../api/rtk';
import { useDebounce } from '../../hooks/useDebounce';
import ChipsInput from '../../components/ChipsInput';
import ResumeViewerModal from '../../components/ResumeViewerModal';
import { Avatar, Badge, Button, EmptyState, ErrorState, Input, Modal, PageHeader, Pagination, Select, Skeleton, Stars, Textarea } from '../../components/ui';
import { EXPERIENCE_LEVELS, NEXT_STATUS, STATUS_LABEL } from '../../utils/constants';
import { downloadFile } from '../../utils/download';
import { formatDate, timeAgo } from '../../utils/format';

const STATUS_CHIPS = ['applied', 'viewed', 'shortlisted', 'interview_scheduled', 'hired', 'rejected'];
const ACTION_LABEL = { shortlisted: 'Shortlist', interview_scheduled: 'Schedule interview', hired: 'Hire', rejected: 'Reject' };

function InterviewModal({ app, open, onClose }) {
  const [f, setF] = useState({ date: '', time: '', meetingLink: '', notes: '' });
  const [setStatus, { isLoading }] = useSetApplicationStatusMutation();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    try { await setStatus({ id: app._id, status: 'interview_scheduled', interviewDetails: { ...f, notes: f.notes || undefined } }).unwrap(); toast.success('Interview scheduled. The candidate was notified.'); onClose(); }
    catch (e) { toast.error(rtkErr(e)); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Schedule interview: ${app?.applicant?.fullName}`}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={isLoading} disabled={!f.date || !f.time || !f.meetingLink} onClick={submit}>Send invite</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Date" type="date" min={new Date().toISOString().slice(0, 10)} value={f.date} onChange={set('date')} />
        <Input label="Time" type="time" value={f.time} onChange={set('time')} />
        <Input className="sm:col-span-2" label="Meeting link" type="url" placeholder="https://meet.google.com/…" value={f.meetingLink} onChange={set('meetingLink')} />
        <Textarea className="sm:col-span-2" label="Note for the candidate (optional)" rows={3} value={f.notes} onChange={set('notes')} />
      </div>
    </Modal>
  );
}

function NotesModal({ app, open, onClose }) {
  const [text, setText] = useState('');
  const [save, { isLoading }] = useSaveNotesMutation();
  useEffect(() => { if (open) setText(app?.recruiterNotes || ''); }, [open, app]);
  const submit = async () => { try { await save({ id: app._id, recruiterNotes: text }).unwrap(); toast.success('Notes saved'); onClose(); } catch (e) { toast.error(rtkErr(e)); } };
  return (
    <Modal open={open} onClose={onClose} title={`Private notes: ${app?.applicant?.fullName}`}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={isLoading} onClick={submit}>Save notes</Button></>}>
      <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} hint="Only recruiters at your company can see these notes. Candidates never can." />
    </Modal>
  );
}

function MessageModal({ app, open, onClose }) {
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [send, { isLoading }] = useSendMessageMutation();
  const submit = async () => { try { await send({ id: app._id, body: text }).unwrap(); toast.success('Message sent'); onClose(); setText(''); nav(`/messages?app=${app._id}`); } catch (e) { toast.error(rtkErr(e)); } };
  return (
    <Modal open={open} onClose={onClose} title={`Message ${app?.applicant?.fullName}`}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={isLoading} disabled={!text.trim()} onClick={submit}>Send</Button></>}>
      <Textarea rows={5} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Introduce yourself or ask a question about their application." hint="The candidate can reply once you have written to them." />
    </Modal>
  );
}

export default function Applicants() {
  const { id } = useParams();
  const [view, setView] = useState('table');
  const [status, setStatus] = useState('');
  const [exp, setExp] = useState('');
  const [skills, setSkills] = useState([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [resume, setResume] = useState(null);
  const [interview, setInterview] = useState(null);
  const [notes, setNotes] = useState(null);
  const [msg, setMsg] = useState(null);
  const [detail, setDetail] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [dragOver, setDragOver] = useState('');
  const dq = useDebounce(q);
  const board = view === 'board';

  const { data, isLoading, isFetching, error, refetch } = useApplicantsQuery({ jobId: id, status: board ? '' : status, experienceLevel: exp, skills: skills.join(','), q: dq, page: board ? 1 : page, limit: board ? 50 : 10 });
  const [setAppStatus] = useSetApplicationStatusMutation();
  const [bulkStatus, { isLoading: bulking }] = useBulkStatusMutation();
  const [saveNotes] = useSaveNotesMutation();
  const [markViewed] = useMarkViewedMutation();

  useEffect(() => { setPage(1); setSelected([]); }, [status, exp, skills, dq, view]);
  const apps = data?.applications || [];
  const counts = data?.statusCounts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const move = async (app, next) => {
    if (next === 'interview_scheduled') return setInterview(app);
    try { await setAppStatus({ id: app._id, status: next }).unwrap(); toast.success(`Marked as ${STATUS_LABEL[next].toLowerCase()}`); } catch (e) { toast.error(rtkErr(e)); }
  };
  const openResume = async (app) => {
    setResume({ url: app.resumeUrl, name: app.applicant.fullName });
    if (app.status === 'applied') markViewed(app._id); // opening a resume marks it viewed and notifies the candidate
  };
  const doBulk = async (next) => {
    try { const r = await bulkStatus({ ids: selected, status: next }).unwrap(); toast.success(r._message); setSelected([]); } catch (e) { toast.error(rtkErr(e)); }
  };
  const exportCsv = async () => {
    setExporting(true);
    try { await downloadFile(`/applications/jobs/${id}/export`, 'applicants.csv', { status: status || undefined }); } catch (e) { toast.error(e.message); } finally { setExporting(false); }
  };
  const onDrop = (e, col) => {
    e.preventDefault(); setDragOver('');
    const app = apps.find((a) => a._id === e.dataTransfer.getData('text/plain'));
    if (!app || app.status === col) return;
    if (!NEXT_STATUS[app.status].includes(col)) return toast.error(`Cannot move from ${STATUS_LABEL[app.status]} to ${STATUS_LABEL[col]}`);
    move(app, col);
  };
  const allOnPage = apps.length > 0 && apps.every((a) => selected.includes(a._id));
  const toggleAll = () => setSelected(allOnPage ? [] : apps.map((a) => a._id));

  const Actions = ({ a }) => (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Button variant="ghost" className="!px-2" onClick={() => openResume(a)} aria-label="View resume" title="View resume"><FileText className="h-4 w-4" /></Button>
      <Button variant="ghost" className="!px-2" onClick={() => setMsg(a)} aria-label="Message candidate" title="Message"><MessageSquare className="h-4 w-4" /></Button>
      <Button variant="ghost" className={clsx('!px-2', a.recruiterNotes && '!text-brand')} onClick={() => setNotes(a)} aria-label="Private notes" title="Private notes"><StickyNote className="h-4 w-4" /></Button>
      {NEXT_STATUS[a.status].map((n) => <Button key={n} variant={n === 'rejected' ? 'outline' : 'primary'} className={clsx('!px-3 !py-1.5 text-xs', n === 'rejected' && '!text-rose-600')} onClick={() => move(a, n)}>{ACTION_LABEL[n]}</Button>)}
      {a.status === 'interview_scheduled' && <Button variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => setInterview(a)}>Reschedule</Button>}
    </div>
  );

  return (
    <div>
      <Link to="/recruiter/jobs" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand"><ArrowLeft className="h-4 w-4" />My jobs</Link>
      <PageHeader title={data?.job?.title ? `Applicants: ${data.job.title}` : 'Applicants'} subtitle={`${total} total applicants`}
        action={<div className="flex gap-2">
          <div className="inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="View">
            {[['table', Rows3, 'Table'], ['board', KanbanSquare, 'Board']].map(([v, Icon, label]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={clsx('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold', view === v ? 'bg-brand text-brand-ink' : 'text-muted')}><Icon className="h-4 w-4" />{label}</button>))}
          </div>
          <Button variant="outline" loading={exporting} onClick={exportCsv}><Download className="h-4 w-4" />Export CSV</Button>
        </div>} />

      {!board && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button onClick={() => setStatus('')} className={clsx('rounded-full border px-3.5 py-1.5 text-sm font-semibold', !status ? 'border-brand bg-brand text-brand-ink' : 'border-line text-muted hover:border-brand')}>All {total}</button>
          {STATUS_CHIPS.map((s) => <button key={s} onClick={() => setStatus(status === s ? '' : s)} className={clsx('rounded-full border px-3.5 py-1.5 text-sm font-semibold', status === s ? 'border-brand bg-brand text-brand-ink' : 'border-line text-muted hover:border-brand')}>{STATUS_LABEL[s]} {counts[s] || 0}</button>)}
        </div>)}
      <div className="card mb-4 grid gap-4 p-4 md:grid-cols-3">
        <Input label="Search candidate" placeholder="Name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select label="Experience" placeholder="Any experience" options={EXPERIENCE_LEVELS} value={exp} onChange={(e) => setExp(e.target.value)} />
        <ChipsInput label="Skill tags (any of)" value={skills} onChange={setSkills} placeholder="react, sql…" max={10} />
      </div>

      {selected.length > 0 && !board && (
        <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/40 bg-brand-soft px-4 py-2.5" role="region" aria-label="Bulk actions">
          <span className="text-sm font-semibold">{selected.length} selected</span>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" loading={bulking} onClick={() => doBulk('viewed')}>Mark viewed</Button>
            <Button loading={bulking} onClick={() => doBulk('shortlisted')}>Shortlist</Button>
            <Button variant="danger" loading={bulking} onClick={() => doBulk('rejected')}>Reject</Button>
            <Button variant="ghost" onClick={() => setSelected([])}>Clear</Button>
          </div>
        </div>)}

      {error ? <ErrorState message={rtkErr(error)} onRetry={refetch} /> : isLoading ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
        : !apps.length ? <EmptyState icon={Users} title="No applicants match" text="Adjust the filters, or share the job to attract more candidates." />
        : board ? (
          <div className={clsx('grid gap-3 overflow-x-auto pb-2 transition', isFetching && 'opacity-60')} style={{ gridTemplateColumns: `repeat(${STATUS_CHIPS.length}, minmax(14rem, 1fr))` }}>
            {STATUS_CHIPS.map((col) => {
              const items = apps.filter((a) => a.status === col);
              return (
                <section key={col} onDragOver={(e) => { e.preventDefault(); setDragOver(col); }} onDragLeave={() => setDragOver('')} onDrop={(e) => onDrop(e, col)} aria-label={STATUS_LABEL[col]}
                  className={clsx('min-h-[12rem] rounded-xl border-2 border-dashed p-2 transition', dragOver === col ? 'border-brand bg-brand-soft/50' : 'border-transparent bg-line/30')}>
                  <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-bold">{STATUS_LABEL[col]}<span className="rounded-full bg-surface px-2 text-xs text-muted">{items.length}</span></h2>
                  <div className="space-y-2">
                    {items.map((a) => (
                      <article key={a._id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', a._id)} className="card cursor-grab space-y-2 p-3 active:cursor-grabbing">
                        <div className="flex items-center gap-2"><Avatar src={a.applicant.profile?.avatarUrl} name={a.applicant.fullName} size="h-8 w-8" />
                          <button onClick={() => setDetail(a)} className="min-w-0 truncate text-left text-sm font-semibold hover:text-brand">{a.applicant.fullName}</button></div>
                        <p className="text-xs text-muted">{a.applicant.profile?.totalExperienceYears ? `${a.applicant.profile.totalExperienceYears} yrs` : 'Fresher'} · {timeAgo(a.createdAt)}</p>
                        <Stars value={a.rating || 0} onChange={(rating) => saveNotes({ id: a._id, rating })} />
                        <div className="flex flex-wrap gap-1">
                          {NEXT_STATUS[a.status].map((n) => <button key={n} onClick={() => move(a, n)} className="rounded-md border border-line px-2 py-0.5 text-[11px] font-semibold text-muted hover:border-brand hover:text-brand">{ACTION_LABEL[n]}</button>)}
                          <button onClick={() => openResume(a)} className="rounded-md border border-line px-2 py-0.5 text-[11px] font-semibold text-muted hover:border-brand hover:text-brand">Resume</button>
                        </div>
                      </article>))}
                  </div>
                </section>);
            })}
          </div>
        ) : (
          <div className={clsx('card overflow-x-auto transition', isFetching && 'opacity-60')}>
            <table className="w-full min-w-[60rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted"><tr>
                <th className="w-10 px-4 py-3"><input type="checkbox" checked={allOnPage} onChange={toggleAll} aria-label="Select all on page" /></th>
                <th className="px-4 py-3">Candidate</th><th className="px-4 py-3">Experience</th><th className="px-4 py-3">Skills</th><th className="px-4 py-3">Rating</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Applied</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-line">
                {apps.map((a) => (
                  <tr key={a._id} className={clsx('align-top hover:bg-brand-soft/30', selected.includes(a._id) && 'bg-brand-soft/40')}>
                    <td className="px-4 py-3"><input type="checkbox" checked={selected.includes(a._id)} onChange={() => setSelected(selected.includes(a._id) ? selected.filter((x) => x !== a._id) : [...selected, a._id])} aria-label={`Select ${a.applicant.fullName}`} /></td>
                    <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar src={a.applicant.profile?.avatarUrl} name={a.applicant.fullName} />
                      <div className="min-w-0"><button onClick={() => setDetail(a)} className="font-semibold hover:text-brand">{a.applicant.fullName}</button><p className="truncate text-xs text-muted">{a.applicant.profile?.headline || a.applicant.email}</p></div></div></td>
                    <td className="px-4 py-3">{a.applicant.profile?.totalExperienceYears ? `${a.applicant.profile.totalExperienceYears} yrs` : 'Fresher'}</td>
                    <td className="px-4 py-3"><div className="flex max-w-[16rem] flex-wrap gap-1">{a.applicant.profile?.skills?.slice(0, 4).map((s) => <span key={s} className="chip">{s}</span>)}</div></td>
                    <td className="px-4 py-3"><Stars value={a.rating || 0} onChange={(rating) => saveNotes({ id: a._id, rating })} /></td>
                    <td className="px-4 py-3"><Badge status={a.status} />{a.status === 'interview_scheduled' && a.interviewDetails?.date && <p className="mt-1 text-xs text-muted">{formatDate(a.interviewDetails.date, { day: 'numeric', month: 'short' })}, {a.interviewDetails.time}</p>}</td>
                    <td className="px-4 py-3 text-muted">{timeAgo(a.createdAt)}</td>
                    <td className="px-4 py-3"><Actions a={a} /></td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        )}
      {!board && <Pagination pagination={data?.pagination} onPage={setPage} />}
      {board && data?.pagination?.total > 50 && <p className="mt-3 text-center text-xs text-muted">Showing the 50 most recent applicants. Use filters or the table view to see everyone.</p>}

      <ResumeViewerModal open={!!resume} url={resume?.url} name={resume?.name} onClose={() => setResume(null)} />
      <InterviewModal app={interview} open={!!interview} onClose={() => setInterview(null)} />
      <NotesModal app={notes} open={!!notes} onClose={() => setNotes(null)} />
      <MessageModal app={msg} open={!!msg} onClose={() => setMsg(null)} />

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.applicant.fullName} wide>
        {detail && (
          <div className="space-y-5 text-sm">
            <p className="flex items-center gap-2 text-muted"><Mail className="h-4 w-4" />{detail.applicant.email}{detail.applicant.profile?.location && ` · ${detail.applicant.profile.location}`}</p>
            {detail.answers?.some((x) => x.answer) && <section><h3 className="mb-2 font-bold">Screening answers</h3><dl className="space-y-3">{detail.answers.map((x, i) => <div key={i}><dt className="font-semibold">{x.question}</dt><dd className="mt-0.5 whitespace-pre-line rounded-lg bg-canvas p-3">{x.answer || <span className="text-muted">No answer</span>}</dd></div>)}</dl></section>}
            {detail.coverLetter && <section><h3 className="mb-1 font-bold">Cover letter</h3><p className="whitespace-pre-line rounded-lg bg-canvas p-4">{detail.coverLetter}</p></section>}
            {detail.applicant.profile?.experience?.length > 0 && <section><h3 className="mb-2 font-bold">Experience</h3><ul className="space-y-2">{detail.applicant.profile.experience.map((e, i) => <li key={i}><b>{e.title}</b> at {e.company} <span className="text-muted">({formatDate(e.startDate, { month: 'short', year: 'numeric' })} - {e.current || !e.endDate ? 'Present' : formatDate(e.endDate, { month: 'short', year: 'numeric' })})</span></li>)}</ul></section>}
            {detail.applicant.profile?.education?.length > 0 && <section><h3 className="mb-2 font-bold">Education</h3><ul className="space-y-1">{detail.applicant.profile.education.map((e, i) => <li key={i}>{e.degree}{e.fieldOfStudy && `, ${e.fieldOfStudy}`} <span className="text-muted">· {e.institution}</span></li>)}</ul></section>}
            <section><h3 className="mb-2 font-bold">Status history</h3><ul className="flex flex-wrap gap-2">{detail.statusHistory.map((h, i) => <li key={i} className="flex items-center gap-1.5"><Badge status={h.status} /><span className="text-xs text-muted">{formatDate(h.updatedAt)}</span></li>)}</ul></section>
          </div>)}
      </Modal>
    </div>
  );
}

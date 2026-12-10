import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { FileText, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useApplyToJobMutation } from '../api/rtk';
import { Button, Modal, Textarea } from './ui';

export default function ApplyModal({ job, user, open, onClose, onApplied }) {
  const [cover, setCover] = useState('');
  const [file, setFile] = useState(null);
  const [useSaved, setUseSaved] = useState(true);
  const [answers, setAnswers] = useState({});
  const [apply, { isLoading: loading }] = useApplyToJobMutation();
  const input = useRef(null);
  const saved = user?.profile?.resumeUrl;
  const questions = job.screeningQuestions || [];
  const hasResume = (saved && useSaved) || file;
  const answered = questions.every((q) => !q.required || (answers[q.question] || '').trim());

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type !== 'application/pdf') return toast.error('Resume must be a PDF');
    if (f.size > 5 * 1024 * 1024) return toast.error('Resume must be under 5 MB');
    setFile(f); setUseSaved(false);
  };
  const submit = async () => {
    try {
      await apply({
        jobId: job._id, coverLetter: cover, resume: useSaved && saved ? null : file,
        answers: questions.map((q) => ({ question: q.question, answer: (answers[q.question] || '').trim() })),
      }).unwrap();
      toast.success('Application submitted'); onApplied?.(); onClose();
    } catch (e) { toast.error(rtkErr(e)); }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Apply to ${job.title}`}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={loading} disabled={!hasResume || !answered} onClick={submit}>Submit application</Button></>}>
      <div className="space-y-5">
        <div>
          <span className="mb-2 block text-sm font-medium">Resume (PDF)</span>
          <div className="space-y-2">
            {saved && (
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                <input type="radio" checked={useSaved} onChange={() => setUseSaved(true)} />
                <FileText className="h-5 w-5 text-brand" />
                <span className="min-w-0 flex-1 truncate text-sm">{user.profile.resumeOriginalName || 'Saved resume'} <span className="text-muted">(from your profile)</span></span>
              </label>
            )}
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" checked={!useSaved} onChange={() => { setUseSaved(false); if (!file) input.current?.click(); }} />
              <Upload className="h-5 w-5 text-brand" />
              <span className="min-w-0 flex-1 truncate text-sm">{file ? file.name : 'Upload a different PDF'}</span>
              <button type="button" className="text-sm font-semibold text-brand" onClick={() => input.current?.click()}>Choose file</button>
            </label>
            <input ref={input} type="file" accept="application/pdf" hidden onChange={pick} />
          </div>
          {!saved && !file && <p className="mt-2 text-xs text-muted">Tip: save a resume in your <Link to="/profile" className="font-semibold text-brand">profile</Link> to apply faster next time.</p>}
        </div>

        {questions.length > 0 && (
          <div className="space-y-3">
            <span className="block text-sm font-medium">Screening questions</span>
            {questions.map((q) => (
              <Textarea key={q.question} label={`${q.question}${q.required ? ' *' : ''}`} rows={2} maxLength={1000}
                value={answers[q.question] || ''} onChange={(e) => setAnswers({ ...answers, [q.question]: e.target.value })} />
            ))}
          </div>
        )}

        <Textarea label="Cover letter (optional)" rows={6} maxLength={3000} value={cover} onChange={(e) => setCover(e.target.value)} hint={`${cover.length}/3000`}
          placeholder="Tell the recruiter why you are a good fit for this role." />
      </div>
    </Modal>
  );
}

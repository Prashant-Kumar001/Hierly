import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import clsx from 'clsx';
import { Briefcase, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useSignupMutation } from '../../api/rtk';
import { Button, Input } from '../../components/ui';
import AuthShell from './AuthShell';

const ROLES = [
  { value: 'jobseeker', title: 'I am looking for a job', icon: Search },
  { value: 'recruiter', title: 'I am hiring', icon: Briefcase },
];

export default function Signup() {
  const nav = useNavigate();
  const [signup, { isLoading }] = useSignupMutation();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'jobseeker' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { await signup(form).unwrap(); toast.success('Check your email for the verification code'); nav('/verify-email', { state: { email: form.email } }); }
    catch (err) { setError(rtkErr(err)); }
  };

  return (
    <AuthShell title="Create your account" subtitle="It takes a minute." footer={<>Already registered? <Link to="/login" className="font-semibold text-brand">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
          {ROLES.map((r) => (
            <button type="button" key={r.value} role="radio" aria-checked={form.role === r.value} onClick={() => setForm({ ...form, role: r.value })}
              className={clsx('flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-center text-sm font-semibold transition', form.role === r.value ? 'border-brand bg-brand-soft text-brand' : 'border-line text-muted hover:border-brand/50')}>
              <r.icon className="h-5 w-5" />{r.title}
            </button>
          ))}
        </div>
        <Input label="Full name" required autoComplete="name" value={form.fullName} onChange={set('fullName')} />
        <Input label="Email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        <Input label="Password" type="password" required autoComplete="new-password" minLength={8} value={form.password} onChange={set('password')} hint="At least 8 characters, with a letter and a number" />
        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <Button type="submit" loading={isLoading} className="w-full">Create account</Button>
      </form>
    </AuthShell>
  );
}

import { useState } from 'react';
import { Link } from 'react-router';
import { rtkErr, useForgotPasswordMutation } from '../../api/rtk';
import { Button, Input } from '../../components/ui';
import AuthShell from './AuthShell';

export default function ForgotPassword() {
  const [forgot, { isLoading, isSuccess }] = useForgotPasswordMutation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { await forgot(email).unwrap(); } catch (err) { setError(rtkErr(err)); }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we will send you a reset link." footer={<Link to="/login" className="font-semibold text-brand">Back to log in</Link>}>
      {isSuccess ? (
        <p className="rounded-lg bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">If an account exists for {email}, a reset link is on its way. It expires in 15 minutes.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
          <Button type="submit" loading={isLoading} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}

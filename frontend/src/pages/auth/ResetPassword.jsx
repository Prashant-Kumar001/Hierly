import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { rtkErr, useResetPasswordMutation } from '../../api/rtk';
import { Button, Input } from '../../components/ui';
import AuthShell from './AuthShell';

export default function ResetPassword() {
  const { token } = useParams();
  const nav = useNavigate();
  const [reset, { isLoading }] = useResetPasswordMutation();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (password !== confirm) return setError('Passwords do not match');
    try { await reset({ token, password }).unwrap(); toast.success('Password updated. Log in with your new password.'); nav('/login', { replace: true }); }
    catch (err) { setError(rtkErr(err)); }
  };

  return (
    <AuthShell title="Choose a new password" footer={<Link to="/forgot-password" className="font-semibold text-brand">Request a new link</Link>}>
      <form onSubmit={submit} className="space-y-4">
        <Input label="New password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters, with a letter and a number" />
        <Input label="Confirm password" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <Button type="submit" loading={isLoading} className="w-full">Update password</Button>
      </form>
    </AuthShell>
  );
}

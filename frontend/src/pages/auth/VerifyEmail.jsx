import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { rtkErr, useResendOtpMutation, useVerifyEmailMutation } from '../../api/rtk';
import { setUser } from '../../features/authSlice';
import { Button, Input } from '../../components/ui';
import AuthShell from './AuthShell';

export default function VerifyEmail() {
  const { state } = useLocation();
  const email = state?.email;
  const dispatch = useDispatch();
  const nav = useNavigate();
  const [verify, { isLoading }] = useVerifyEmailMutation();
  const [resendOtp] = useResendOtpMutation();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!email) return <Navigate to="/signup" replace />;

  const submit = async (e) => {
    e.preventDefault(); setError('');
    try {
      const { user } = await verify({ email, otp }).unwrap();
      dispatch(setUser(user));
      toast.success('Email verified');
      nav(user.role === 'recruiter' ? '/recruiter/company' : '/profile', { replace: true });
    } catch (err) { setError(rtkErr(err, 'Verification failed')); }
  };
  const resend = async () => {
    try { await resendOtp(email).unwrap(); setCooldown(60); toast.success('New code sent'); } catch (err) { toast.error(rtkErr(err)); }
  };

  return (
    <AuthShell title="Verify your email" subtitle={`We sent a 6-digit code to ${email}. It expires in 10 minutes.`}>
      <form onSubmit={submit} className="space-y-4">
        <Input label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className="[&_input]:text-center [&_input]:text-2xl [&_input]:tracking-[0.5em]" />
        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <Button type="submit" loading={isLoading} disabled={otp.length !== 6} className="w-full">Verify email</Button>
        <button type="button" onClick={resend} disabled={cooldown > 0} className="w-full text-sm font-semibold text-brand disabled:text-muted">
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </button>
      </form>
    </AuthShell>
  );
}

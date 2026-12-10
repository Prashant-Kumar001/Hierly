import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";

import {
  rtkErr,
  useResendOtpMutation,
  useVerifyEmailMutation,
} from "../../api/rtk";

import { setUser } from "../../features/authSlice";
import { Button, Input } from "../../components/ui";
import AuthShell from "./AuthShell";

export default function VerifyEmail() {
  const { state } = useLocation();
  const email = state?.email;

  const dispatch = useDispatch();
  const nav = useNavigate();

  const [verify, { isLoading }] = useVerifyEmailMutation();
  const [resendOtp, { isLoading: isResending }] = useResendOtpMutation();

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!email) {
    return <Navigate to="/signup" replace />;
  }

  const submit = async (e) => {
    e.preventDefault();

    if (otp.length !== 6 || isLoading || isResending) return;

    setError("");

    try {
      const { user } = await verify({ email, otp }).unwrap();

      dispatch(setUser(user));

      toast.success("Email verified successfully!");

      nav(user.role === "recruiter" ? "/recruiter/company" : "/profile", {
        replace: true,
      });
    } catch (err) {
      setError(rtkErr(err, "Invalid verification code"));
      setOtp("");
    }
  };

  const resend = async () => {
    if (cooldown > 0 || isResending || isLoading) return;

    setError("");

    try {
      await resendOtp(email).unwrap();

      setOtp("");
      setCooldown(60);

      toast.success("A new verification code has been sent!");
    } catch (err) {
      toast.error(rtkErr(err, "Failed to resend code"));
    }
  };

  const busy = isLoading || isResending;

  return (
    <AuthShell
      title="Verify your email"
      subtitle="One last step before getting started with Hirely."
    >
      <div className="space-y-6">
        {/* Email information */}
        <div className="rounded-xl border border-brand/20 bg-brand/5 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10">
              <svg
                className="h-5 w-5 text-brand"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.8"
                  d="M3 7l9 6 9-6M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>

            <div className="min-w-0">
              <p className="text-xs text-muted">Verification email sent to</p>
              <p className="break-all text-sm font-semibold text-primary">
                {email}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Input
              label="6-digit verification code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              required
              disabled={busy}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              className="[&_input]:text-center [&_input]:text-3xl [&_input]:font-bold [&_input]:tracking-[0.5em] [&_input]:py-4"
            />

            <p className="text-xs text-muted">
              Enter the verification code sent to your email. The code expires
              in 10 minutes.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-600"
            >
              <span className="font-bold">!</span>
              <p>{error}</p>
            </div>
          )}

          <Button
            type="submit"
            loading={isLoading}
            disabled={otp.length !== 6 || busy}
            className="w-full justify-center"
          >
            {isLoading ? "Verifying email..." : "Verify email"}
          </Button>

          <div className="border-t border-border pt-5 text-center">
            <p className="mb-3 text-sm text-muted">
              Didn't receive the verification code?
            </p>

            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0 || busy}
              className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-brand transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isResending ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                  Sending new code...
                </>
              ) : cooldown > 0 ? (
                `Resend code in ${cooldown}s`
              ) : (
                "Resend verification code"
              )}
            </button>
          </div>
        </form>

        <div className="flex items-center justify-center gap-2 text-xs text-muted">
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z"
            />
          </svg>
          Your account verification is secure and private.
        </div>
      </div>
    </AuthShell>
  );
}

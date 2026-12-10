import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import { rtkErr, useLoginMutation, useResendOtpMutation } from "../../api/rtk";
import { setUser } from "../../features/authSlice";
import { Button, Input } from "../../components/ui";
import AuthShell from "./AuthShell";

const HOME = {
  jobseeker: "/jobs",
  recruiter: "/recruiter/dashboard",
  admin: "/admin",
};

export default function Login() {
  const dispatch = useDispatch();
  const nav = useNavigate();
  const { state } = useLocation();
  const [login, { isLoading }] = useLoginMutation();
  const [resendOtp] = useResendOtpMutation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const { user } = await login(form).unwrap();
      dispatch(setUser(user)); // set before navigating so route guards see the session
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}`);
      nav(state?.from || HOME[user.role] || "/", { replace: true });
    } catch (err) {
      if (err?.data?.code === "EMAIL_NOT_VERIFIED") {
        resendOtp(form.email);
        nav("/verify-email", { state: { email: form.email } });
      } else setError(rtkErr(err, "Could not log in"));
    }
  };

  return (
    <AuthShell
      title="Log in"
      subtitle="Pick up where you left off."
      footer={
        <>
          New here?{" "}
          <Link to="/signup" className="font-semibold text-brand">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={set("email")}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={set("password")}
        />
        {error && (
          <p className="text-sm text-rose-600" role="alert">
            {error}
          </p>
        )}
        <div className="text-right">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-brand"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" loading={isLoading} className="w-full">
          Log in
        </Button>
      </form>
    </AuthShell>
  );
}

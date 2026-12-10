import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router';
import { Download, Laptop, Moon, Sun, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { api, rtkErr, useChangePasswordMutation, useDeleteAccountMutation, useLogoutAllDevicesMutation, useUpdatePreferencesMutation, useUpdateProfileMutation } from '../api/rtk';
import { clearUser } from '../features/authSlice';
import { setTheme } from '../features/themeSlice';
import { clearRecent } from '../features/recentSlice';
import { Button, ConfirmModal, Input, Modal, PageHeader, Tabs, Toggle } from '../components/ui';
import { downloadFile } from '../utils/download';

const strength = (p) => {
  const score = [p.length >= 8, p.length >= 12, /[A-Z]/.test(p) && /[a-z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
  return { score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'][score], color: ['bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500', 'bg-emerald-600'][score] };
};

const PREFS = {
  jobseeker: [
    ['emailApplicationUpdates', 'Application updates', 'Email me when I am shortlisted, rejected or hired.'],
    ['emailInterviews', 'Interview invitations', 'Email me the date, time and meeting link.'],
    ['emailJobAlerts', 'Job alert digests', 'Email me jobs matching my saved alert keywords.'],
    ['emailMessages', 'Messages from recruiters', 'Email me when a recruiter writes to me.'],
  ],
  recruiter: [
    ['emailNewApplicants', 'New applicants', 'Email me each time someone applies to my jobs.'],
    ['emailMessages', 'Messages from candidates', 'Email me when a candidate replies.'],
  ],
  admin: [],
};

export default function Settings() {
  const dispatch = useDispatch();
  const nav = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const mode = useSelector((s) => s.theme.mode);
  const [tab, setTab] = useState('account');
  const [name, setName] = useState(user.fullName);
  const [updateProfile, { isLoading: savingName }] = useUpdateProfileMutation();
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [changePassword, { isLoading: changing }] = useChangePasswordMutation();
  const [logoutAll, { isLoading: loggingOut }] = useLogoutAllDevicesMutation();
  const [updatePrefs, { isLoading: savingPrefs }] = useUpdatePreferencesMutation();
  const [deleteAccount, { isLoading: deleting }] = useDeleteAccountMutation();
  const [delOpen, setDelOpen] = useState(false);
  const [del, setDel] = useState({ password: '', confirm: '' });
  const [exporting, setExporting] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const st = strength(pw.newPassword);

  const saveName = async () => {
    try { await updateProfile({ fullName: name }).unwrap(); toast.success('Name updated'); } catch (e) { toast.error(rtkErr(e)); }
  };
  const submitPw = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error('New passwords do not match');
    try { await changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword }).unwrap(); toast.success('Password changed. Other devices were signed out.'); setPw({ currentPassword: '', newPassword: '', confirm: '' }); }
    catch (err) { toast.error(rtkErr(err)); }
  };
  const doLogoutAll = async () => {
    try { await logoutAll().unwrap(); dispatch(clearUser()); dispatch(api.util.resetApiState()); toast.success('Signed out everywhere'); nav('/login'); } catch (e) { toast.error(rtkErr(e)); }
  };
  const togglePref = async (key, value) => {
    try { await updatePrefs({ [key]: value }).unwrap(); } catch (e) { toast.error(rtkErr(e)); }
  };
  const exportData = async () => {
    setExporting(true);
    try { await downloadFile('/users/export', 'my-hirely-data.json'); toast.success('Your data was downloaded'); } catch (e) { toast.error(e.message); } finally { setExporting(false); }
  };
  const doDelete = async () => {
    try { await deleteAccount(del).unwrap(); dispatch(clearUser()); dispatch(clearRecent()); dispatch(api.util.resetApiState()); toast.success('Account deleted'); nav('/'); } catch (e) { toast.error(rtkErr(e)); }
  };

  const prefs = PREFS[user.role] || [];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" subtitle={`${user.email} · ${user.role}`} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'account', label: 'Account' }, { value: 'security', label: 'Security' }, { value: 'notifications', label: 'Notifications' }, { value: 'appearance', label: 'Appearance' }, { value: 'data', label: 'Privacy & data' }]} />

      <div className="mt-4 space-y-4">
        {tab === 'account' && (
          <section className="card space-y-4 p-6">
            <h2 className="text-lg font-bold">Account</h2>
            <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Email" value={user.email} disabled hint="Your email is your login and cannot be changed here." />
            <div className="flex items-center gap-3 text-sm text-muted"><span className="chip capitalize">{user.role}</span>{user.isVerified && <span>Email verified</span>}</div>
            <Button loading={savingName} disabled={name.trim().length < 2 || name === user.fullName} onClick={saveName}>Save changes</Button>
          </section>
        )}

        {tab === 'security' && (
          <>
            <form onSubmit={submitPw} className="card space-y-4 p-6">
              <h2 className="text-lg font-bold">Change password</h2>
              <Input label="Current password" type="password" autoComplete="current-password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
              <div>
                <Input label="New password" type="password" autoComplete="new-password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} hint="At least 8 characters, with a letter and a number" />
                {pw.newPassword && <div className="mt-2 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><div className={clsx('h-full transition-all', st.color)} style={{ width: `${(st.score / 5) * 100}%` }} /></div><span className="w-20 text-xs text-muted">{st.label}</span></div>}
              </div>
              <Input label="Confirm new password" type="password" autoComplete="new-password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
              <Button type="submit" loading={changing}>Update password</Button>
            </form>
            <section className="card flex flex-wrap items-center justify-between gap-3 p-6">
              <div><h2 className="text-lg font-bold">Sign out everywhere</h2><p className="text-sm text-muted">Ends every active session on all browsers and devices, including this one.</p></div>
              <Button variant="outline" onClick={() => setConfirmLogoutAll(true)}>Sign out of all devices</Button>
            </section>
          </>
        )}

        {tab === 'notifications' && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Email notifications</h2>
            <p className="mb-2 text-sm text-muted">In-app notifications always stay on. Choose which ones also reach your inbox.</p>
            {prefs.length === 0 ? <p className="py-4 text-sm text-muted">Admin accounts have no email preferences.</p> : (
              <div className="divide-y divide-line">{prefs.map(([key, label, desc]) => (
                <Toggle key={key} label={label} description={desc} disabled={savingPrefs} checked={user.preferences?.[key] ?? (key !== 'emailNewApplicants')} onChange={(v) => togglePref(key, v)} />))}</div>
            )}
          </section>
        )}

        {tab === 'appearance' && (
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-bold">Theme</h2>
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
              {[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'Match system', Laptop]].map(([v, label, Icon]) => (
                <button key={v} role="radio" aria-checked={mode === v} onClick={() => dispatch(setTheme(v))}
                  className={clsx('flex flex-col items-center gap-2 rounded-xl border-2 p-5 text-sm font-semibold transition', mode === v ? 'border-brand bg-brand-soft text-brand' : 'border-line text-muted hover:border-brand/50')}>
                  <Icon className="h-6 w-6" />{label}
                </button>))}
            </div>
          </section>
        )}

        {tab === 'data' && (
          <>
            <section className="card flex flex-wrap items-center justify-between gap-3 p-6">
              <div><h2 className="text-lg font-bold">Download your data</h2><p className="text-sm text-muted">A JSON file with your profile, applications, messages and notifications.</p></div>
              <Button variant="outline" loading={exporting} onClick={exportData}><Download className="h-4 w-4" />Export data</Button>
            </section>
            {user.role !== 'admin' && (
              <section className="card border-rose-500/40 p-6">
                <h2 className="text-lg font-bold text-rose-600">Delete account</h2>
                <p className="mt-1 text-sm text-muted">Permanently removes your profile, applications, messages and saved items. {user.role === 'recruiter' && 'If you are the only recruiter of your company, its jobs and applications are deleted too. '}This cannot be undone.</p>
                <Button variant="danger" className="mt-4" onClick={() => setDelOpen(true)}><Trash2 className="h-4 w-4" />Delete my account</Button>
              </section>
            )}
          </>
        )}
      </div>

      <ConfirmModal open={confirmLogoutAll} onClose={() => setConfirmLogoutAll(false)} onConfirm={doLogoutAll} loading={loggingOut} title="Sign out of all devices?" confirmLabel="Sign out everywhere" text="You will need to log in again on every device." />
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Delete your account"
        footer={<><Button variant="outline" onClick={() => setDelOpen(false)}>Cancel</Button><Button variant="danger" loading={deleting} disabled={!del.password || del.confirm !== 'DELETE'} onClick={doDelete}>Permanently delete</Button></>}>
        <div className="space-y-4">
          <Input label="Your password" type="password" autoComplete="current-password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} />
          <Input label="Type DELETE to confirm" value={del.confirm} onChange={(e) => setDel({ ...del, confirm: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
}

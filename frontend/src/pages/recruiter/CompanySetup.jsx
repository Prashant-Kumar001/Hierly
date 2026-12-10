import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Camera, Clock, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { rtkErr, useAddRecruiterMutation, useCreateCompanyMutation, useMyCompanyQuery, useRemoveRecruiterMutation, useUpdateCompanyMutation, useUploadLogoMutation } from '../../api/rtk';
import { Avatar, Button, Input, PageHeader, Select, Skeleton, Textarea } from '../../components/ui';
import { COMPANY_SIZES } from '../../utils/constants';

const BLANK = { name: '', description: '', website: '', industry: '', companySize: '1-10', location: '' };

export default function CompanySetup() {
  const user = useSelector((s) => s.auth.user);
  const hasCompany = !!user.company;
  const { data, isLoading } = useMyCompanyQuery(undefined, { skip: !hasCompany });
  const [createCompany, { isLoading: creating }] = useCreateCompanyMutation();
  const [updateCompany, { isLoading: updating }] = useUpdateCompanyMutation();
  const [uploadLogo] = useUploadLogoMutation();
  const [addRecruiter] = useAddRecruiterMutation();
  const [removeRecruiter] = useRemoveRecruiterMutation();
  const [form, setForm] = useState(null);
  const [email, setEmail] = useState('');
  const logoInput = useRef(null);
  const company = data?.company;

  const f = form || (company ? { name: company.name, description: company.description || '', website: company.website || '', industry: company.industry || '', companySize: company.companySize, location: company.location || '' } : BLANK);
  const set = (k) => (e) => setForm({ ...f, [k]: e.target.value });
  const isOwner = !company || String(company.owner) === String(user._id);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (company) { await updateCompany({ ...f, website: f.website || undefined }).unwrap(); toast.success('Company updated'); }
      else { await createCompany(f).unwrap(); toast.success('Company created. Waiting for admin verification.'); }
      setForm(null);
    } catch (err) { toast.error(rtkErr(err)); }
  };
  const logo = async (file) => { if (!file) return; try { await uploadLogo(file).unwrap(); toast.success('Logo updated'); } catch (err) { toast.error(rtkErr(err)); } };
  const add = async () => { try { await addRecruiter(email).unwrap(); setEmail(''); toast.success('Recruiter added'); } catch (err) { toast.error(rtkErr(err)); } };
  const remove = async (id) => { try { await removeRecruiter(id).unwrap(); toast.success('Recruiter removed'); } catch (err) { toast.error(rtkErr(err)); } };

  if (hasCompany && isLoading) return <Skeleton className="mx-auto h-96 max-w-3xl" />;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={company ? 'Company profile' : 'Set up your company'} subtitle={company ? undefined : 'Job seekers see this on every job you post.'} />
      {company && (
        <div className={`mb-6 flex items-center gap-3 rounded-xl p-4 text-sm ${company.isVerified ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'}`}>
          {company.isVerified ? <ShieldCheck className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
          <p>{company.isVerified ? 'Your company is verified. You can publish jobs.' : 'Verification pending. You can draft jobs now; publishing unlocks once an admin approves your company.'}</p>
        </div>
      )}
      <form onSubmit={save} className="card space-y-4 p-6">
        {company && (
          <div className="flex items-center gap-4">
            <div className="relative"><Avatar src={company.logoUrl} name={company.name} size="h-20 w-20" square />
              {isOwner && <button type="button" onClick={() => logoInput.current?.click()} className="absolute -bottom-1 -right-1 rounded-full bg-brand p-1.5 text-brand-ink" aria-label="Change logo"><Camera className="h-3.5 w-3.5" /></button>}
              <input ref={logoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { logo(e.target.files[0]); e.target.value = ''; }} /></div>
            <p className="text-sm text-muted">Square logo, JPG/PNG/WebP up to 2 MB.</p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Company name" required disabled={!isOwner} value={f.name} onChange={set('name')} />
          <Input label="Industry" disabled={!isOwner} value={f.industry} onChange={set('industry')} placeholder="e.g. Fintech" />
          <Select label="Company size" disabled={!isOwner} options={COMPANY_SIZES} value={f.companySize} onChange={set('companySize')} />
          <Input label="Headquarters" disabled={!isOwner} value={f.location} onChange={set('location')} />
          <Input className="sm:col-span-2" label="Website" type="url" disabled={!isOwner} value={f.website} onChange={set('website')} placeholder="https://" />
          <Textarea className="sm:col-span-2" label="About the company" rows={6} disabled={!isOwner} value={f.description} onChange={set('description')} maxLength={5000} />
        </div>
        {isOwner && <Button type="submit" loading={creating || updating}>{company ? 'Save changes' : 'Create company'}</Button>}
      </form>

      {company && isOwner && (
        <section className="card mt-6 p-6">
          <h2 className="mb-1 text-lg font-bold">Recruiting team</h2>
          <p className="mb-4 text-sm text-muted">Teammates need a verified recruiter account without a company.</p>
          <ul className="divide-y divide-line">
            {company.recruiters?.map((r) => (
              <li key={r._id} className="flex items-center gap-3 py-3">
                <Avatar src={r.profile?.avatarUrl} name={r.fullName} /><div className="flex-1"><p className="font-semibold">{r.fullName}{String(r._id) === String(company.owner) && <span className="chip ml-2">Owner</span>}</p><p className="text-xs text-muted">{r.email}</p></div>
                {String(r._id) !== String(company.owner) && <button onClick={() => remove(r._id)} className="rounded-md p-2 text-muted hover:text-rose-600" aria-label={`Remove ${r.fullName}`}><Trash2 className="h-4 w-4" /></button>}
              </li>))}
          </ul>
          <div className="mt-4 flex gap-2"><input className="input" type="email" placeholder="teammate@company.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Teammate email" /><Button variant="outline" disabled={!email} onClick={add}><UserPlus className="h-4 w-4" />Add</Button></div>
        </section>
      )}
    </div>
  );
}

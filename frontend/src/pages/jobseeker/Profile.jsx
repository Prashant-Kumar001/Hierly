import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Camera, Eye, FileText, Plus, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import {
  rtkErr,
  useDeleteResumeMutation,
  useUpdateAlertsMutation,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
  useUploadResumeMutation,
} from "../../api/rtk";
import { setUser } from "../../features/authSlice";
import ChipsInput from "../../components/ChipsInput";
import ResumeViewerModal from "../../components/ResumeViewerModal";
import {
  Avatar,
  Button,
  Input,
  PageHeader,
  Select,
  Spinner,
  Tabs,
  Textarea,
} from "../../components/ui";
import { formatBytes } from "../../utils/files";
import { timeAgo, toInputDate } from "../../utils/format";

const emptyExp = () => ({
  title: "",
  company: "",
  location: "",
  startDate: "",
  endDate: "",
  current: false,
  description: "",
});
const emptyEdu = () => ({
  institution: "",
  degree: "",
  fieldOfStudy: "",
  startYear: "",
  endYear: "",
  grade: "",
});

const completeness = (u) => {
  const p = u.profile || {};
  const checks = [
    p.headline,
    p.bio,
    p.location,
    p.skills?.length,
    p.experience?.length,
    p.education?.length,
    p.resumeUrl,
    p.avatarUrl,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
};

export default function Profile() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const p = user.profile || {};
  const [tab, setTab] = useState("basics");
  const [saving, setSaving] = useState(false);
  const [viewer, setViewer] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [upProfile] = useUpdateProfileMutation();
  const [upAlerts] = useUpdateAlertsMutation();
  const [upResume] = useUploadResumeMutation();
  const [delResume] = useDeleteResumeMutation();
  const [upAvatar] = useUploadAvatarMutation();
  const userApi = {
    updateProfile: (b) => upProfile(b).unwrap(),
    updateAlerts: (b) => upAlerts(b).unwrap(),
    uploadResume: (f) => upResume(f).unwrap(),
    deleteResume: () => delResume().unwrap(),
    uploadAvatar: (f) => upAvatar(f).unwrap(),
  };
  const resumeInput = useRef(null);
  const [drag, setDrag] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [deletingResume, setDeletingResume] = useState(false);
  const avatarInput = useRef(null);

  const [basics, setBasics] = useState({
    fullName: user.fullName,
    headline: p.headline || "",
    bio: p.bio || "",
    location: p.location || "",
    linkedin: p.socialLinks?.linkedin || "",
    github: p.socialLinks?.github || "",
    portfolio: p.socialLinks?.portfolio || "",
  });
  const [skills, setSkills] = useState(p.skills || []);
  const [experience, setExperience] = useState(
    (p.experience || []).map((e) => ({
      ...e,
      startDate: toInputDate(e.startDate),
      endDate: toInputDate(e.endDate),
    })),
  );
  const [education, setEducation] = useState(p.education || []);
  const [alerts, setAlerts] = useState({
    keywords: user.jobAlerts?.keywords || [],
    location: user.jobAlerts?.location || "",
    frequency: user.jobAlerts?.frequency || "off",
  });

  const run = async (fn, okMsg) => {
    setSaving(true);
    try {
      const { user: u } = await fn();
      dispatch(setUser(u));
      toast.success(okMsg);
    } catch (e) {
      toast.error(rtkErr(e));
    } finally {
      setSaving(false);
    }
  };
  const saveBasics = () =>
    run(
      () =>
        userApi.updateProfile({
          fullName: basics.fullName,
          headline: basics.headline,
          bio: basics.bio,
          location: basics.location,
          socialLinks: {
            linkedin: basics.linkedin,
            github: basics.github,
            portfolio: basics.portfolio,
          },
        }),
      "Profile saved",
    );
  const saveSkills = () =>
    run(() => userApi.updateProfile({ skills }), "Skills saved");
  const saveExperience = () =>
    run(
      () =>
        userApi.updateProfile({
          experience: experience.map((e) => ({
            ...e,
            endDate: e.current || !e.endDate ? null : e.endDate,
          })),
        }),
      "Experience saved",
    );
  const saveEducation = () =>
    run(
      () =>
        userApi.updateProfile({
          education: education.map((e) => ({
            ...e,
            startYear: e.startYear || undefined,
            endYear: e.endYear || undefined,
          })),
        }),
      "Education saved",
    );
  const saveAlerts = () =>
    run(
      () => userApi.updateAlerts(alerts),
      alerts.frequency === "off" ? "Job alerts turned off" : "Job alerts saved",
    );

  const upload = async (fn, file, max, okMsg) => {
    if (!file) return;
    if (file.size > max * 1024 * 1024)
      return toast.error(`File must be under ${max} MB`);
    setUploading(true);
    try {
      const { user: u } = await fn(file);
      dispatch(setUser(u));
      toast.success(okMsg);
    } catch (e) {
      toast.error(rtkErr(e));
    } finally {
      setUploading(false);
    }
  };

  const pickResume = async (file) => {
    setResumeError("");
    if (!file) return;
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    )
      return setResumeError("Please choose a PDF file.");
    if (file.size > 5 * 1024 * 1024)
      return setResumeError(
        `That file is ${formatBytes(file.size)}. The limit is 5 MB.`,
      );
    await upload(
      userApi.uploadResume,
      file,
      5,
      p.resumeUrl ? "Resume replaced" : "Resume uploaded",
    );
  };
  const removeResume = async () => {
    setDeletingResume(true);
    try {
      const { user: u } = await userApi.deleteResume();
      dispatch(setUser(u));
      toast.success("Resume removed");
    } catch (e) {
      toast.error(rtkErr(e));
    } finally {
      setDeletingResume(false);
    }
  };
  const updList = (list, setList, i, patch) =>
    setList(list.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const pct = completeness(user);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Your profile"
        subtitle="Recruiters see this when you apply."
      />
      <div className="card mb-6 flex flex-col items-center gap-5 p-6 sm:flex-row">
        <div className="relative">
          <Avatar src={p.avatarUrl} name={user.fullName} size="h-20 w-20" />
          <button
            onClick={() => avatarInput.current?.click()}
            className="absolute -bottom-1 -right-1 rounded-full bg-brand p-1.5 text-brand-ink shadow"
            aria-label="Change photo"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
          <input
            ref={avatarInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) =>
              upload(
                userApi.uploadAvatar,
                e.target.files[0],
                2,
                "Photo updated",
              )
            }
          />
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-xl font-bold">{user.fullName}</h2>
          <p className="text-sm text-muted">
            {p.headline || "Add a headline so recruiters know what you do"}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-sm font-semibold">{pct}% complete</span>
          </div>
        </div>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "basics", label: "Basics" },
          {
            value: "experience",
            label: "Experience",
            count: experience.length,
          },
          { value: "education", label: "Education", count: education.length },
          { value: "skills", label: "Skills", count: skills.length },
          { value: "resume", label: "Resume" },
          { value: "alerts", label: "Job alerts" },
        ]}
      />

      <div className="card mt-4 p-4 sm:p-6">
        {tab === "basics" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full name"
              value={basics.fullName}
              onChange={(e) =>
                setBasics({ ...basics, fullName: e.target.value })
              }
            />
            <Input
              label="Location"
              value={basics.location}
              onChange={(e) =>
                setBasics({ ...basics, location: e.target.value })
              }
              placeholder="City, State"
            />
            <Input
              className="sm:col-span-2"
              label="Headline"
              maxLength={140}
              value={basics.headline}
              onChange={(e) =>
                setBasics({ ...basics, headline: e.target.value })
              }
              placeholder="e.g. Full-stack developer with 3 years in fintech"
            />
            <Textarea
              className="sm:col-span-2"
              label="About you"
              value={basics.bio}
              onChange={(e) => setBasics({ ...basics, bio: e.target.value })}
              maxLength={2000}
            />
            <Input
              label="LinkedIn"
              type="url"
              value={basics.linkedin}
              onChange={(e) =>
                setBasics({ ...basics, linkedin: e.target.value })
              }
              placeholder="https://linkedin.com/in/…"
            />
            <Input
              label="GitHub"
              type="url"
              value={basics.github}
              onChange={(e) => setBasics({ ...basics, github: e.target.value })}
              placeholder="https://github.com/…"
            />
            <Input
              className="sm:col-span-2"
              label="Portfolio"
              type="url"
              value={basics.portfolio}
              onChange={(e) =>
                setBasics({ ...basics, portfolio: e.target.value })
              }
            />
            <div className="sm:col-span-2">
              <Button loading={saving} onClick={saveBasics}>
                Save basics
              </Button>
            </div>
          </div>
        )}

        {tab === "experience" && (
          <div className="space-y-5">
            {experience.length === 0 && (
              <p className="text-sm text-muted">
                No experience added yet. Freshers can skip this section.
              </p>
            )}
            {experience.map((e, i) => (
              <div
                key={i}
                className="space-y-3 rounded-lg border border-line p-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Job title"
                    value={e.title}
                    onChange={(ev) =>
                      updList(experience, setExperience, i, {
                        title: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="Company"
                    value={e.company}
                    onChange={(ev) =>
                      updList(experience, setExperience, i, {
                        company: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="Start date"
                    type="date"
                    value={e.startDate}
                    onChange={(ev) =>
                      updList(experience, setExperience, i, {
                        startDate: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="End date"
                    type="date"
                    disabled={e.current}
                    value={e.endDate}
                    onChange={(ev) =>
                      updList(experience, setExperience, i, {
                        endDate: ev.target.value,
                      })
                    }
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={e.current}
                    onChange={(ev) =>
                      updList(experience, setExperience, i, {
                        current: ev.target.checked,
                      })
                    }
                  />
                  I currently work here
                </label>
                <Textarea
                  label="What did you do?"
                  rows={3}
                  value={e.description}
                  onChange={(ev) =>
                    updList(experience, setExperience, i, {
                      description: ev.target.value,
                    })
                  }
                />
                <button
                  className="inline-flex items-center gap-1 text-sm font-semibold text-rose-600"
                  onClick={() =>
                    setExperience(experience.filter((_, n) => n !== i))
                  }
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => setExperience([...experience, emptyExp()])}
              >
                <Plus className="h-4 w-4" />
                Add experience
              </Button>
              <Button loading={saving} onClick={saveExperience}>
                Save experience
              </Button>
            </div>
          </div>
        )}

        {tab === "education" && (
          <div className="space-y-5">
            {education.map((e, i) => (
              <div
                key={i}
                className="space-y-3 rounded-lg border border-line p-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Institution"
                    value={e.institution}
                    onChange={(ev) =>
                      updList(education, setEducation, i, {
                        institution: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="Degree"
                    value={e.degree}
                    onChange={(ev) =>
                      updList(education, setEducation, i, {
                        degree: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="Field of study"
                    value={e.fieldOfStudy || ""}
                    onChange={(ev) =>
                      updList(education, setEducation, i, {
                        fieldOfStudy: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="Grade"
                    value={e.grade || ""}
                    onChange={(ev) =>
                      updList(education, setEducation, i, {
                        grade: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="Start year"
                    type="number"
                    value={e.startYear || ""}
                    onChange={(ev) =>
                      updList(education, setEducation, i, {
                        startYear: ev.target.value,
                      })
                    }
                  />
                  <Input
                    label="End year"
                    type="number"
                    value={e.endYear || ""}
                    onChange={(ev) =>
                      updList(education, setEducation, i, {
                        endYear: ev.target.value,
                      })
                    }
                  />
                </div>
                <button
                  className="inline-flex items-center gap-1 text-sm font-semibold text-rose-600"
                  onClick={() =>
                    setEducation(education.filter((_, n) => n !== i))
                  }
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => setEducation([...education, emptyEdu()])}
              >
                <Plus className="h-4 w-4" />
                Add education
              </Button>
              <Button loading={saving} onClick={saveEducation}>
                Save education
              </Button>
            </div>
          </div>
        )}

        {tab === "skills" && (
          <div className="space-y-4">
            <ChipsInput
              label="Your skills"
              value={skills}
              onChange={setSkills}
              placeholder="React, Node.js, SQL…"
              max={50}
            />
            <p className="text-xs text-muted">
              Recruiters can filter applicants by these tags. Add the ones you
              are strongest at.
            </p>
            <Button loading={saving} onClick={saveSkills}>
              Save skills
            </Button>
          </div>
        )}

        {tab === "resume" && (
          <div className="space-y-4">
            {p.resumeUrl && (
              <div className="rounded-xl border border-line p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
                    <FileText className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {p.resumeOriginalName || "resume.pdf"}
                    </p>
                    <p className="text-xs text-muted">
                      PDF{p.resumeSize ? ` · ${formatBytes(p.resumeSize)}` : ""}
                      {p.resumeUpdatedAt
                        ? ` · updated ${timeAgo(p.resumeUpdatedAt)}`
                        : ""}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
                  <Button
                    className="col-span-2 sm:col-span-1"
                    onClick={() => setViewer(true)}
                  >
                    <Eye className="h-4 w-4" />
                    Preview
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => resumeInput.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    Replace
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-rose-600!"
                    loading={deletingResume}
                    onClick={removeResume}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                </div>
              </div>
            )}

            <div
              role="button"
              tabIndex={0}
              aria-label="Upload resume"
              onClick={() => !uploading && resumeInput.current?.click()}
              onKeyDown={(e) =>
                (e.key === "Enter" || e.key === " ") &&
                resumeInput.current?.click()
              }
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                pickResume(e.dataTransfer.files?.[0]);
              }}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${drag ? "border-brand bg-brand-soft" : "border-line hover:border-brand/60"}`}
            >
              {uploading ? (
                <>
                  <Spinner className="h-6 w-6 text-brand" />
                  <p className="text-sm font-semibold">Uploading…</p>
                </>
              ) : (
                <>
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Upload className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-semibold">
                    {p.resumeUrl
                      ? "Drop a new PDF to replace your resume"
                      : "Drop your resume here, or tap to browse"}
                  </p>
                  <p className="text-xs text-muted">PDF only, up to 5 MB</p>
                </>
              )}
            </div>
            {resumeError && (
              <p className="text-sm text-rose-600" role="alert">
                {resumeError}
              </p>
            )}
            <input
              ref={resumeInput}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(e) => {
                pickResume(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <p className="text-xs text-muted">
              Only recruiters of companies you apply to can open your resume. It
              is never shown publicly.
            </p>
            <ResumeViewerModal
              open={viewer}
              onClose={() => setViewer(false)}
              url={p.resumeUrl}
              name={p.resumeOriginalName?.replace(/\.pdf$/i, "")}
            />
          </div>
        )}

        {tab === "alerts" && (
          <div className="max-w-xl space-y-4">
            <p className="text-sm text-muted">
              Get an email when new jobs match your keywords.
            </p>
            <ChipsInput
              label="Keywords"
              value={alerts.keywords}
              onChange={(keywords) => setAlerts({ ...alerts, keywords })}
              max={10}
              placeholder="e.g. react developer"
            />
            <Input
              label="Location (optional)"
              value={alerts.location}
              onChange={(e) =>
                setAlerts({ ...alerts, location: e.target.value })
              }
            />
            <Select
              label="How often"
              options={[
                { value: "off", label: "Off" },
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
              ]}
              value={alerts.frequency}
              onChange={(e) =>
                setAlerts({ ...alerts, frequency: e.target.value })
              }
            />
            <Button
              loading={saving}
              disabled={alerts.frequency !== "off" && !alerts.keywords.length}
              onClick={saveAlerts}
            >
              Save alert settings
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

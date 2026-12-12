import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { API_URL } from "../config";
import { clearUser, setUser } from "../features/authSlice";

const raw = fetchBaseQuery({ baseUrl: API_URL, credentials: "include" });

// Re-auth wrapper: an expired/missing access cookie triggers one shared refresh, then the request is replayed.
let refreshing = null;
const baseQuery = async (args, api, extra) => {
  let result = await raw(args, api, extra);
  const code = result.error?.data?.code;
  const url = typeof args === "string" ? args : args.url;
  if (
    result.error?.status === 401 &&
    ["TOKEN_EXPIRED", "NO_TOKEN"].includes(code) &&
    !url.startsWith("/auth/")
  ) {
    refreshing ??= Promise.resolve(
      raw({ url: "/auth/refresh", method: "POST" }, api, extra),
    ).finally(() => {
      refreshing = null;
    });
    const r = await refreshing;
    if (r.error) {
      api.dispatch(clearUser());
      return result;
    }
    result = await raw(args, api, extra);
  }
  // signed out from another device, or the account was blocked: drop the local session right away
  if (
    (result.error?.status === 401 &&
      ["SESSION_REVOKED", "TOKEN_INVALID"].includes(code)) ||
    (result.error?.status === 403 &&
      result.error.data?.code === "ACCOUNT_BLOCKED")
  )
    api.dispatch(clearUser());
  return result;
};

const clean = (o = {}) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== "" && v != null && !(Array.isArray(v) && !v.length),
    ),
  );
const unwrap = (res) => ({ ...(res?.data ?? {}), _message: res?.message });
const form = (field, file, extra = {}) => {
  const f = new FormData();
  Object.entries(extra).forEach(([k, v]) => v != null && f.append(k, v));
  if (file) f.append(field, file);
  return f;
};

export const rtkErr = (e, fallback = "Something went wrong") =>
  e?.data?.details?.[0]?.message ||
  e?.data?.message ||
  (e?.status === "FETCH_ERROR" ? "Cannot reach the server" : fallback);

// Mutations/queries whose response carries { user } keep the cached auth user in sync
const syncUser = async (_arg, { dispatch, queryFulfilled }) => {
  try {
    const { data } = await queryFulfilled;
    if (data?.user) dispatch(setUser(data.user));
  } catch {
    /* handled by caller */
  }
};

export const api = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: [
    "Jobs",
    "Job",
    "Saved",
    "Recommended",
    "MyJobs",
    "MyApps",
    "Applicants",
    "Analytics",
    "Notifications",
    "Threads",
    "Thread",
    "Unread",
    "Company",
    "Companies",
    "Following",
    "MyCompany",
    "Interviews",
    "Audit",
    "Admin",
    "Sessions",
  ],
  keepUnusedDataFor: 120,
  refetchOnReconnect: true,
  refetchOnFocus: true,
  endpoints: (b) => {
    const q = (query, providesTags, extra = {}) =>
      b.query({ query, transformResponse: unwrap, providesTags, ...extra });
    const m = (query, invalidatesTags, extra = {}) =>
      b.mutation({
        query,
        transformResponse: unwrap,
        invalidatesTags,
        ...extra,
      });

    return {
      // ---------- auth ----------
      me: q(() => "/auth/me", undefined, {
        async onQueryStarted(_a, { dispatch, queryFulfilled }) {
          try {
            const { data } = await queryFulfilled;
            dispatch(setUser(data.user));
          } catch {
            dispatch(clearUser());
          }
        },
      }),
      signup: m((body) => ({ url: "/auth/signup", method: "POST", body })),
      verifyEmail: m(
        (body) => ({ url: "/auth/verify-email", method: "POST", body }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      resendOtp: m((email) => ({
        url: "/auth/resend-otp",
        method: "POST",
        body: { email },
      })),
      login: m(
        (body) => ({ url: "/auth/login", method: "POST", body }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      logout: m(() => ({ url: "/auth/logout", method: "POST" })),
      forgotPassword: m((email) => ({
        url: "/auth/forgot-password",
        method: "POST",
        body: { email },
      })),
      resetPassword: m(({ token, password }) => ({
        url: `/auth/reset-password/${token}`,
        method: "POST",
        body: { password },
      })),
      changePassword: m(
        (body) => ({ url: "/auth/change-password", method: "POST", body }),
        ["Sessions"],
      ),
      logoutAllDevices: m(() => ({ url: "/auth/logout-all", method: "POST" })),
      sessions: q(() => "/auth/sessions", ["Sessions"]),
      revokeSession: m(
        (id) => ({ url: `/auth/sessions/${id}`, method: "DELETE" }),
        ["Sessions"],
      ),
      revokeOtherSessions: m(
        () => ({ url: "/auth/sessions/revoke-others", method: "POST" }),
        ["Sessions"],
      ),

      // ---------- user ----------
      updateProfile: m(
        (body) => ({ url: "/users/profile", method: "PUT", body }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      uploadResume: m(
        (file) => ({
          url: "/users/resume",
          method: "POST",
          body: form("resume", file),
        }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      deleteResume: m(
        () => ({ url: "/users/resume", method: "DELETE" }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      uploadAvatar: m(
        (file) => ({
          url: "/users/avatar",
          method: "POST",
          body: form("avatar", file),
        }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      updateAlerts: m(
        (body) => ({ url: "/users/job-alerts", method: "PUT", body }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      updatePreferences: m(
        (body) => ({ url: "/users/preferences", method: "PUT", body }),
        undefined,
        { onQueryStarted: syncUser },
      ),
      deleteAccount: m((body) => ({
        url: "/users/me",
        method: "DELETE",
        body,
      })),

      // ---------- jobs ----------
      searchJobs: q((p) => ({ url: "/jobs", params: clean(p) }), ["Jobs"]),
      getJob: q(
        (id) => `/jobs/${id}`,
        (r, e, id) => [{ type: "Job", id }],
      ),
      relatedJobs: q(
        (id) => `/jobs/${id}/related`,
        (r, e, id) => [{ type: "Job", id: `rel-${id}` }],
      ),
      recommendedJobs: q(() => "/jobs/recommended", ["Recommended"]),
      savedJobs: q(() => "/jobs/saved/me", ["Saved"]),
      toggleSave: m(
        (id) => ({ url: `/jobs/${id}/save`, method: "POST" }),
        (r, e, id) => ["Saved", "Jobs", "Recommended", { type: "Job", id }],
      ),
      reportJob: m(({ id, reason }) => ({
        url: `/jobs/${id}/report`,
        method: "POST",
        body: { reason },
      })),
      homeStats: q(() => "/jobs/stats/overview", ["Jobs"]),
      salaryInsights: q((p) => ({
        url: "/jobs/insights/salary",
        params: clean(p),
      })),
      myJobs: q(
        (p) => ({ url: "/jobs/mine/list", params: clean(p) }),
        ["MyJobs"],
      ),
      jobForEdit: q((id) => `/jobs/${id}/edit`, undefined, {
        keepUnusedDataFor: 0,
      }),
      createJob: m(
        (body) => ({ url: "/jobs", method: "POST", body }),
        ["MyJobs", "Jobs", "Analytics"],
      ),
      updateJob: m(
        ({ id, ...body }) => ({ url: `/jobs/${id}`, method: "PUT", body }),
        (r, e, { id }) => ["MyJobs", "Jobs", "Analytics", { type: "Job", id }],
      ),
      duplicateJob: m(
        (id) => ({ url: `/jobs/${id}/duplicate`, method: "POST" }),
        ["MyJobs"],
      ),
      setJobStatus: m(
        ({ id, status }) => ({
          url: `/jobs/${id}/status`,
          method: "PATCH",
          body: { status },
        }),
        ["MyJobs", "Jobs", "Analytics"],
      ),
      deleteJob: m(
        (id) => ({ url: `/jobs/${id}`, method: "DELETE" }),
        ["MyJobs", "Jobs", "Analytics"],
      ),

      // ---------- applications ----------
      applyToJob: m(
        ({ jobId, coverLetter, resume, answers }) => ({
          url: `/applications/jobs/${jobId}`,
          method: "POST",
          body: form("resume", resume, {
            coverLetter,
            answers: JSON.stringify(answers || []),
          }),
        }),
        (r, e, { jobId }) => [
          "MyApps",
          "Recommended",
          { type: "Job", id: jobId },
        ],
      ),
      myApplications: q(
        (p) => ({ url: "/applications/mine", params: clean(p) }),
        ["MyApps"],
      ),
      withdrawApplication: m(
        (id) => ({ url: `/applications/${id}`, method: "DELETE" }),
        ["MyApps"],
      ),
      applicants: q(
        ({ jobId, ...p }) => ({
          url: `/applications/jobs/${jobId}/applicants`,
          params: clean(p),
        }),
        ["Applicants"],
      ),
      setApplicationStatus: m(
        ({ id, ...body }) => ({
          url: `/applications/${id}/status`,
          method: "PATCH",
          body,
        }),
        ["Applicants", "Interviews", "Threads", "Analytics"],
      ),
      bulkStatus: m(
        (body) => ({ url: "/applications/bulk-status", method: "PATCH", body }),
        ["Applicants", "Analytics"],
      ),
      saveNotes: m(
        ({ id, ...body }) => ({
          url: `/applications/${id}/notes`,
          method: "PATCH",
          body,
        }),
        ["Applicants"],
      ),
      markViewed: m(
        (id) => ({ url: `/applications/${id}`, method: "GET" }),
        ["Applicants"],
      ),
      upcomingInterviews: q(
        () => "/applications/interviews/upcoming",
        ["Interviews"],
      ),

      // ---------- notifications ----------
      notifications: q(
        (p) => ({ url: "/notifications", params: clean(p) }),
        ["Notifications"],
      ),
      readNotification: m(
        (id) => ({ url: `/notifications/${id}/read`, method: "PATCH" }),
        ["Notifications"],
      ),
      readAllNotifications: m(
        () => ({ url: "/notifications/read-all", method: "PATCH" }),
        ["Notifications"],
      ),
      deleteNotification: m(
        (id) => ({ url: `/notifications/${id}`, method: "DELETE" }),
        ["Notifications"],
      ),

      // ---------- messages ----------
      threads: q(() => "/messages/threads", ["Threads"]),
      // Opening a thread marks it read on the server, so refresh the unread badge and the thread list afterwards
      thread: q(
        (id) => `/messages/application/${id}`,
        (r, e, id) => [{ type: "Thread", id }],
        {
          async onQueryStarted(_id, { dispatch, queryFulfilled }) {
            try {
              await queryFulfilled;
              dispatch(api.util.invalidateTags(["Unread", "Threads"]));
            } catch {
              /* ignore */
            }
          },
        },
      ),
      sendMessage: m(
        ({ id, body }) => ({
          url: `/messages/application/${id}`,
          method: "POST",
          body: { body },
        }),
        (r, e, { id }) => [{ type: "Thread", id }, "Threads", "Unread"],
      ),
      unreadMessages: q(() => "/messages/unread-count", ["Unread"]),

      // ---------- companies ----------
      companies: q(
        (p) => ({ url: "/companies", params: clean(p) }),
        ["Companies"],
      ),
      company: q(
        (id) => `/companies/${id}`,
        (r, e, id) => [{ type: "Company", id }],
      ),
      toggleFollow: m(
        (id) => ({ url: `/companies/${id}/follow`, method: "POST" }),
        (r, e, id) => [{ type: "Company", id }, "Following"],
      ),
      followedCompanies: q(() => "/companies/followed/me", ["Following"]),
      myCompany: q(() => "/companies/mine", ["MyCompany"]),
      createCompany: m(
        (body) => ({ url: "/companies", method: "POST", body: clean(body) }),
        ["MyCompany"],
        {
          async onQueryStarted(_a, { dispatch, queryFulfilled }) {
            try {
              await queryFulfilled;
              dispatch(
                api.endpoints.me.initiate(undefined, { forceRefetch: true }),
              );
            } catch {
              /* shown by caller */
            }
          },
        },
      ),
      updateCompany: m(
        (body) => ({ url: "/companies/mine", method: "PUT", body }),
        ["MyCompany"],
      ),
      uploadLogo: m(
        (file) => ({
          url: "/companies/mine/logo",
          method: "POST",
          body: form("logo", file),
        }),
        ["MyCompany"],
      ),
      addRecruiter: m(
        (email) => ({
          url: "/companies/mine/recruiters",
          method: "POST",
          body: { email },
        }),
        ["MyCompany"],
      ),
      removeRecruiter: m(
        (id) => ({ url: `/companies/mine/recruiters/${id}`, method: "DELETE" }),
        ["MyCompany"],
      ),

      // ---------- analytics ----------
      recruiterAnalytics: q(() => "/analytics/recruiter", ["Analytics"]),

      // ---------- admin ----------
      adminStats: q(() => "/admin/stats", ["Admin"]),
      adminCompanies: q(
        (p) => ({ url: "/admin/companies", params: clean(p) }),
        ["Admin"],
      ),
      verifyCompany: m(
        ({ id, approved }) => ({
          url: `/admin/companies/${id}/verify`,
          method: "PATCH",
          body: { approved },
        }),
        ["Admin", "Audit", "Companies"],
      ),
      adminUsers: q(
        (p) => ({ url: "/admin/users", params: clean(p) }),
        ["Admin"],
      ),
      blockUser: m(
        ({ id, blocked }) => ({
          url: `/admin/users/${id}/block`,
          method: "PATCH",
          body: { blocked },
        }),
        ["Admin", "Audit"],
      ),
      adminJobs: q(
        (p) => ({ url: "/admin/jobs", params: clean(p) }),
        ["Admin"],
      ),
      dismissFlag: m(
        (id) => ({ url: `/admin/jobs/${id}/dismiss-flag`, method: "PATCH" }),
        ["Admin", "Audit"],
      ),
      removeJobAdmin: m(
        (id) => ({ url: `/admin/jobs/${id}`, method: "DELETE" }),
        ["Admin", "Audit", "Jobs"],
      ),
      auditLogs: q(
        (p) => ({ url: "/admin/audit", params: clean(p) }),
        ["Audit"],
      ),
      announce: m(
        (body) => ({ url: "/admin/announcements", method: "POST", body }),
        ["Audit"],
      ),
    };
  },
});

export const {
  useMeQuery,
  useSignupMutation,
  useVerifyEmailMutation,
  useResendOtpMutation,
  useLoginMutation,
  useLogoutMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useChangePasswordMutation,
  useLogoutAllDevicesMutation,
  useSessionsQuery,
  useRevokeSessionMutation,
  useRevokeOtherSessionsMutation,
  useUpdateProfileMutation,
  useUploadResumeMutation,
  useDeleteResumeMutation,
  useUploadAvatarMutation,
  useUpdateAlertsMutation,
  useUpdatePreferencesMutation,
  useDeleteAccountMutation,
  useSearchJobsQuery,
  useGetJobQuery,
  useRelatedJobsQuery,
  useRecommendedJobsQuery,
  useSavedJobsQuery,
  useToggleSaveMutation,
  useReportJobMutation,
  useSalaryInsightsQuery,
  useHomeStatsQuery,
  useMyJobsQuery,
  useJobForEditQuery,
  useCreateJobMutation,
  useUpdateJobMutation,
  useDuplicateJobMutation,
  useSetJobStatusMutation,
  useDeleteJobMutation,
  useApplyToJobMutation,
  useMyApplicationsQuery,
  useWithdrawApplicationMutation,
  useApplicantsQuery,
  useSetApplicationStatusMutation,
  useBulkStatusMutation,
  useSaveNotesMutation,
  useMarkViewedMutation,
  useUpcomingInterviewsQuery,
  useNotificationsQuery,
  useReadNotificationMutation,
  useReadAllNotificationsMutation,
  useDeleteNotificationMutation,
  useThreadsQuery,
  useThreadQuery,
  useSendMessageMutation,
  useUnreadMessagesQuery,
  useCompaniesQuery,
  useCompanyQuery,
  useToggleFollowMutation,
  useFollowedCompaniesQuery,
  useMyCompanyQuery,
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
  useUploadLogoMutation,
  useAddRecruiterMutation,
  useRemoveRecruiterMutation,
  useRecruiterAnalyticsQuery,
  useAdminStatsQuery,
  useAdminCompaniesQuery,
  useVerifyCompanyMutation,
  useAdminUsersQuery,
  useBlockUserMutation,
  useAdminJobsQuery,
  useDismissFlagMutation,
  useRemoveJobAdminMutation,
  useAuditLogsQuery,
  useAnnounceMutation,
} = api;

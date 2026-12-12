import { createBrowserRouter } from "react-router";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import ErrorPage from "./pages/ErrorPage";
import { Spinner } from "./components/ui";

// Route-level code splitting: each page is its own chunk, loaded on first visit.
const page = (load) => ({
  lazy: async () => ({ Component: (await load()).default }),
});
const guard = (roles) => ({ element: <ProtectedRoute roles={roles} /> });

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    ErrorBoundary: ErrorPage,
    HydrateFallback: () => (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="h-6 w-6 text-brand" />
      </div>
    ),
    children: [
      { index: true, ...page(() => import("./pages/Home.jsx")) },
      { path: "jobs", ...page(() => import("./pages/Jobs.jsx")) },
      { path: "jobs/:id", ...page(() => import("./pages/JobDetails.jsx")) },
      { path: "companies", ...page(() => import("./pages/Companies.jsx")) },
      {
        path: "companies/:id",
        ...page(() => import("./pages/CompanyPage.jsx")),
      },
      { path: "insights", ...page(() => import("./pages/Insights.jsx")) },
      { path: "login", ...page(() => import("./pages/auth/Login.jsx")) },
      { path: "signup", ...page(() => import("./pages/auth/Signup.jsx")) },
      {
        path: "verify-email",
        ...page(() => import("./pages/auth/VerifyEmail.jsx")),
      },
      {
        path: "forgot-password",
        ...page(() => import("./pages/auth/ForgotPassword.jsx")),
      },
      {
        path: "reset-password/:token",
        ...page(() => import("./pages/auth/ResetPassword.jsx")),
      },

      {
        ...guard(),
        children: [
          {
            path: "notifications",
            ...page(() => import("./pages/Notifications.jsx")),
          },
          { path: "messages", ...page(() => import("./pages/Messages.jsx")) },
          {
            path: "interviews",
            ...page(() => import("./pages/Interviews.jsx")),
          },
          { path: "settings", ...page(() => import("./pages/Settings.jsx")) },
        ],
      },
      {
        ...guard(["jobseeker"]),
        children: [
          {
            path: "profile",
            ...page(() => import("./pages/jobseeker/Profile.jsx")),
          },
          {
            path: "saved",
            ...page(() => import("./pages/jobseeker/SavedJobs.jsx")),
          },
          {
            path: "applications",
            ...page(() => import("./pages/jobseeker/MyApplications.jsx")),
          },
        ],
      },
      {
        ...guard(["recruiter"]),
        children: [
          {
            path: "recruiter/dashboard",
            ...page(() => import("./pages/recruiter/Dashboard.jsx")),
          },
          {
            path: "recruiter/company",
            ...page(() => import("./pages/recruiter/CompanySetup.jsx")),
          },
          {
            path: "recruiter/jobs",
            ...page(() => import("./pages/recruiter/MyJobs.jsx")),
          },
          {
            path: "recruiter/jobs/new",
            ...page(() => import("./pages/recruiter/JobForm.jsx")),
          },
          {
            path: "recruiter/jobs/:id/edit",
            ...page(() => import("./pages/recruiter/JobForm.jsx")),
          },
          {
            path: "recruiter/jobs/:id/applicants",
            ...page(() => import("./pages/recruiter/Applicants.jsx")),
          },
        ],
      },
      {
        ...guard(["admin"]),
        children: [
          {
            path: "admin",
            ...page(() => import("./pages/admin/AdminHome.jsx")),
          },
          {
            path: "admin/companies",
            ...page(() => import("./pages/admin/AdminCompanies.jsx")),
          },
          {
            path: "admin/users",
            ...page(() => import("./pages/admin/AdminUsers.jsx")),
          },
          {
            path: "admin/jobs",
            ...page(() => import("./pages/admin/AdminJobs.jsx")),
          },
          {
            path: "admin/audit",
            ...page(() => import("./pages/admin/AdminAudit.jsx")),
          },
        ],
      },
      { path: "*", ...page(() => import("./pages/NotFound.jsx")) },
    ],
  },
]);

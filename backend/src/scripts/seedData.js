/**
 * Demo data for Hirely.
 *   npm run seed:data            -> seeds an empty database (refuses if data exists)
 *   npm run seed:data -- --reset -> wipes ALL collections first, then seeds
 *
 * Every demo account uses the password:  Password@123
 */
import mongoose from "mongoose";
import { env } from "../config/env.js";
import User from "../models/User.js";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import Notification from "../models/Notification.js";
import Message from "../models/Message.js";
import AuditLog from "../models/AuditLog.js";
import Resume from "../models/Resume.js";
import { resumePath } from "../services/resumes.js";

const PASSWORD = "Password@123";
const RESET = process.argv.includes("--reset");

// Builds a small but valid one-page PDF so the resume viewer has something real to show
const makePdf = (title, lines) => {
  const esc = (s) =>
    String(s)
      .replace(/[^\x20-\x7e]/g, "")
      .replace(/[\\()]/g, "\\$&");
  const content = [
    "BT",
    "/F1 22 Tf",
    "56 780 Td",
    `(${esc(title)}) Tj`,
    "/F1 11 Tf",
    ...lines.flatMap((l) => ["0 -22 Td", `(${esc(l)}) Tj`]),
    "ET",
  ].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objs.map((o, i) => {
    const at = Buffer.byteLength(pdf);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, "latin1");
};

// deterministic pseudo-random so every run produces the same dataset
let seed = 20240607;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) =>
  a
    .map((v) => [rnd(), v])
    .sort((x, y) => x[0] - y[0])
    .map((x) => x[1]);
const between = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const daysFromNow = (n) => new Date(Date.now() + n * 864e5);
const monthsAgo = (n) => new Date(Date.now() - n * 30.44 * 864e5);
const weighted = (pairs) => {
  const t = pairs.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * t;
  for (const [v, w] of pairs) {
    if ((r -= w) <= 0) return v;
  }
  return pairs[0][0];
};

// ---------------------------------------------------------------- companies
const COMPANIES = [
  {
    name: "Nimbus Labs",
    industry: "SaaS",
    companySize: "51-200",
    location: "Bengaluru, Karnataka",
    verified: true,
    website: "https://nimbuslabs.example.com",
    description:
      "Nimbus Labs builds workflow automation software used by 4,000 teams. We ship weekly, write things down, and keep meetings short.",
    recruiter: { fullName: "Aarav Mehta", email: "recruiter@hirely.dev" },
    second: { fullName: "Isha Kapoor", email: "recruiter2@hirely.dev" },
  },
  {
    name: "Gomti Digital",
    industry: "IT Services",
    companySize: "201-500",
    location: "Lucknow, Uttar Pradesh",
    verified: true,
    website: "https://gomtidigital.example.com",
    description:
      "A Lucknow-born engineering and design studio building web and mobile products for banks, retailers and public-sector clients across India.",
    recruiter: {
      fullName: "Neha Srivastava",
      email: "recruiter.gomti@hirely.dev",
    },
  },
  {
    name: "PayPulse",
    industry: "Fintech",
    companySize: "201-500",
    location: "Mumbai, Maharashtra",
    verified: true,
    website: "https://paypulse.example.com",
    description:
      "PayPulse powers UPI and card payments for 30,000 merchants. Reliability, security and clear APIs are the whole job here.",
    recruiter: {
      fullName: "Rohan Desai",
      email: "recruiter.paypulse@hirely.dev",
    },
  },
  {
    name: "GreenGrid Energy",
    industry: "Climate Tech",
    companySize: "51-200",
    location: "Pune, Maharashtra",
    verified: true,
    website: "https://greengrid.example.com",
    description:
      "We build software that helps factories cut energy use. Small teams, real hardware, measurable impact.",
    recruiter: {
      fullName: "Meera Joshi",
      email: "recruiter.greengrid@hirely.dev",
    },
  },
  {
    name: "Kaizen Health",
    industry: "Healthtech",
    companySize: "11-50",
    location: "Hyderabad, Telangana",
    verified: true,
    website: "https://kaizenhealth.example.com",
    description:
      "Kaizen Health connects patients with clinics for follow-up care. We are a small team that cares a lot about getting the details right.",
    recruiter: {
      fullName: "Dr. Sana Qureshi",
      email: "recruiter.kaizen@hirely.dev",
    },
  },
  {
    name: "Orbit Commerce",
    industry: "E-commerce",
    companySize: "1000+",
    location: "Gurugram, Haryana",
    verified: true,
    website: "https://orbitcommerce.example.com",
    description:
      "One of India's larger online marketplaces, serving 12 million shoppers. Large scale, fast iteration, plenty of room to grow.",
    recruiter: {
      fullName: "Vikram Singh",
      email: "recruiter.orbit@hirely.dev",
    },
  },
  {
    name: "PixelForge Studio",
    industry: "Design & Media",
    companySize: "11-50",
    location: "Noida, Uttar Pradesh",
    verified: true,
    website: "https://pixelforge.example.com",
    description:
      "Brand, product and motion design for startups. We hire people who sweat typography and care about craft.",
    recruiter: {
      fullName: "Tanya Arora",
      email: "recruiter.pixelforge@hirely.dev",
    },
  },
  // left unverified on purpose so the admin verification queue has something to review
  {
    name: "Zenith Robotics",
    industry: "Robotics",
    companySize: "11-50",
    location: "Delhi",
    verified: false,
    website: "https://zenithrobotics.example.com",
    description:
      "Warehouse robotics startup, pre-Series A. Waiting for verification.",
    recruiter: {
      fullName: "Kabir Malhotra",
      email: "recruiter.zenith@hirely.dev",
    },
  },
];

// ---------------------------------------------------------------- jobs
// c = company index, ageDays = how long ago it was posted, dl = deadline in days from now (negative = expired)
const J = (
  c,
  title,
  category,
  skills,
  level,
  type,
  mode,
  location,
  min,
  max,
  extra = {},
) => ({
  c,
  title,
  category,
  skills,
  level,
  type,
  mode,
  location,
  min,
  max,
  openings: 1,
  ageDays: between(1, 25),
  dl: between(10, 40),
  ...extra,
});
const JOBS = [
  J(
    0,
    "Senior Full-Stack Engineer",
    "Engineering",
    ["React", "Node.js", "MongoDB", "TypeScript"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Bengaluru, Karnataka",
    2400000,
    3600000,
    {
      openings: 2,
      questions: [
        {
          question: "Describe a system you scaled and what broke first.",
          required: true,
        },
        { question: "Notice period?", required: false },
      ],
    },
  ),
  J(
    0,
    "Frontend Engineer (React)",
    "Engineering",
    ["React", "JavaScript", "Tailwind CSS", "Redux"],
    "1-3 yrs",
    "Full-time",
    "Remote",
    "Remote, India",
    1200000,
    2000000,
    {
      questions: [
        {
          question: "Share a link to something you built with React.",
          required: true,
        },
      ],
    },
  ),
  J(
    0,
    "Product Designer",
    "Design",
    ["Figma", "UX Research", "Prototyping"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Bengaluru, Karnataka",
    1800000,
    2800000,
  ),
  J(
    0,
    "Engineering Intern",
    "Engineering",
    ["JavaScript", "React", "Git"],
    "Fresher",
    "Internship",
    "Onsite",
    "Bengaluru, Karnataka",
    240000,
    360000,
    { openings: 3 },
  ),
  J(
    1,
    "Node.js Backend Developer",
    "Engineering",
    ["Node.js", "Express", "MongoDB", "REST"],
    "1-3 yrs",
    "Full-time",
    "Onsite",
    "Lucknow, Uttar Pradesh",
    600000,
    1100000,
    { openings: 2 },
  ),
  J(
    1,
    "Mobile App Developer (Flutter)",
    "Engineering",
    ["Flutter", "Dart", "Firebase"],
    "1-3 yrs",
    "Full-time",
    "Onsite",
    "Lucknow, Uttar Pradesh",
    500000,
    1000000,
  ),
  J(
    1,
    "QA Automation Engineer",
    "Engineering",
    ["Selenium", "Cypress", "JavaScript", "API Testing"],
    "1-3 yrs",
    "Full-time",
    "Hybrid",
    "Lucknow, Uttar Pradesh",
    500000,
    900000,
  ),
  J(
    1,
    "Business Development Executive",
    "Sales",
    ["Lead Generation", "CRM", "Negotiation"],
    "Fresher",
    "Full-time",
    "Onsite",
    "Lucknow, Uttar Pradesh",
    300000,
    500000,
    { openings: 4 },
  ),
  J(
    1,
    "HR Generalist",
    "Human Resources",
    ["Recruitment", "Onboarding", "Payroll"],
    "1-3 yrs",
    "Full-time",
    "Onsite",
    "Lucknow, Uttar Pradesh",
    350000,
    600000,
  ),
  J(
    2,
    "Staff Backend Engineer, Payments",
    "Engineering",
    ["Java", "Spring Boot", "PostgreSQL", "Kafka"],
    "5+ yrs",
    "Full-time",
    "Hybrid",
    "Mumbai, Maharashtra",
    3500000,
    5500000,
    {
      questions: [
        {
          question: "Have you worked on idempotent payment flows?",
          required: true,
        },
      ],
    },
  ),
  J(
    2,
    "Risk Analyst",
    "Finance",
    ["SQL", "Python", "Risk Modeling", "Excel"],
    "1-3 yrs",
    "Full-time",
    "Onsite",
    "Mumbai, Maharashtra",
    1000000,
    1700000,
  ),
  J(
    2,
    "Data Analyst",
    "Data",
    ["SQL", "Python", "Tableau", "Statistics"],
    "1-3 yrs",
    "Full-time",
    "Hybrid",
    "Mumbai, Maharashtra",
    900000,
    1500000,
  ),
  J(
    2,
    "Security Engineer",
    "Engineering",
    ["AppSec", "AWS", "Threat Modeling", "Python"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Mumbai, Maharashtra",
    2200000,
    3400000,
  ),
  J(
    3,
    "Embedded Software Engineer",
    "Engineering",
    ["C++", "RTOS", "MQTT", "Linux"],
    "3-5 yrs",
    "Full-time",
    "Onsite",
    "Pune, Maharashtra",
    1500000,
    2400000,
  ),
  J(
    3,
    "Data Engineer",
    "Data",
    ["Python", "Airflow", "SQL", "AWS"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Pune, Maharashtra",
    1800000,
    2800000,
  ),
  J(
    3,
    "Operations Associate",
    "Operations",
    ["Excel", "Vendor Management", "Reporting"],
    "Fresher",
    "Full-time",
    "Onsite",
    "Pune, Maharashtra",
    280000,
    420000,
    { openings: 2 },
  ),
  J(
    4,
    "Full-Stack Developer",
    "Engineering",
    ["React", "Node.js", "PostgreSQL", "HIPAA"],
    "1-3 yrs",
    "Full-time",
    "Hybrid",
    "Hyderabad, Telangana",
    1100000,
    1900000,
  ),
  J(
    4,
    "Customer Support Specialist",
    "Customer Support",
    ["Communication", "Zendesk", "Empathy"],
    "Fresher",
    "Full-time",
    "Onsite",
    "Hyderabad, Telangana",
    250000,
    380000,
    { openings: 3 },
  ),
  J(
    4,
    "Content Marketing Manager",
    "Marketing",
    ["SEO", "Content Strategy", "Analytics"],
    "3-5 yrs",
    "Full-time",
    "Remote",
    "Remote, India",
    1200000,
    1900000,
  ),
  J(
    5,
    "Senior Product Manager",
    "Product",
    ["Roadmapping", "SQL", "A/B Testing", "Stakeholder Management"],
    "5+ yrs",
    "Full-time",
    "Hybrid",
    "Gurugram, Haryana",
    3000000,
    4800000,
  ),
  J(
    5,
    "Growth Marketing Lead",
    "Marketing",
    ["Performance Marketing", "SEO", "Analytics", "CRM"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Gurugram, Haryana",
    1800000,
    3000000,
  ),
  J(
    5,
    "React Native Developer",
    "Engineering",
    ["React Native", "TypeScript", "Redux", "REST"],
    "1-3 yrs",
    "Full-time",
    "Hybrid",
    "Gurugram, Haryana",
    1200000,
    2100000,
    { openings: 2 },
  ),
  J(
    5,
    "Supply Chain Analyst",
    "Operations",
    ["SQL", "Excel", "Forecasting"],
    "1-3 yrs",
    "Contract",
    "Onsite",
    "Gurugram, Haryana",
    700000,
    1100000,
  ),
  J(
    6,
    "Motion Designer",
    "Design",
    ["After Effects", "Illustration", "Storyboarding"],
    "1-3 yrs",
    "Contract",
    "Remote",
    "Remote, India",
    600000,
    1000000,
  ),
  J(
    6,
    "UI Designer",
    "Design",
    ["Figma", "Design Systems", "Typography"],
    "Fresher",
    "Full-time",
    "Onsite",
    "Noida, Uttar Pradesh",
    300000,
    500000,
  ),
  J(
    6,
    "Part-time Copywriter",
    "Marketing",
    ["Copywriting", "Editing", "Brand Voice"],
    "1-3 yrs",
    "Part-time",
    "Remote",
    "Remote, India",
    240000,
    420000,
  ),
  // closed / expired / draft examples
  J(
    0,
    "DevOps Engineer",
    "Engineering",
    ["AWS", "Docker", "Kubernetes", "Terraform"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Bengaluru, Karnataka",
    2000000,
    3200000,
    { status: "closed", ageDays: 70, dl: -20 },
  ),
  J(
    2,
    "Compliance Officer",
    "Finance",
    ["RBI Regulations", "Audit", "Reporting"],
    "5+ yrs",
    "Full-time",
    "Onsite",
    "Mumbai, Maharashtra",
    2500000,
    3800000,
    { status: "closed", ageDays: 55, dl: -8 },
  ),
  J(
    1,
    "UX Researcher",
    "Design",
    ["User Interviews", "Surveys", "Figma"],
    "1-3 yrs",
    "Full-time",
    "Hybrid",
    "Lucknow, Uttar Pradesh",
    600000,
    1000000,
    { status: "draft", ageDays: 2, dl: 30 },
  ),
  J(
    5,
    "Data Scientist, Search",
    "Data",
    ["Python", "Machine Learning", "SQL", "Ranking"],
    "3-5 yrs",
    "Full-time",
    "Hybrid",
    "Gurugram, Haryana",
    2400000,
    3800000,
    { status: "draft", ageDays: 1, dl: 45 },
  ),
];

const DUTIES = {
  Engineering: {
    resp: [
      "Design, build and ship features end to end",
      "Write tests and review teammates' code",
      "Investigate production issues and fix root causes",
      "Improve performance, reliability and developer experience",
    ],
    req: [
      "Solid fundamentals in data structures and system design",
      "Comfortable reading unfamiliar code",
      "Clear written communication",
      "Ownership mindset",
    ],
  },
  Design: {
    resp: [
      "Turn rough ideas into polished, usable designs",
      "Run quick usability tests and iterate",
      "Maintain and extend the design system",
      "Work closely with engineers during build",
    ],
    req: [
      "A portfolio that shows your process",
      "Strong visual and typographic sense",
      "Comfort with feedback",
      "Experience shipping real products",
    ],
  },
  Data: {
    resp: [
      "Build reliable pipelines and dashboards",
      "Answer business questions with data",
      "Define and track key metrics",
      "Document datasets so others can self-serve",
    ],
    req: [
      "Strong SQL",
      "Python or R for analysis",
      "Ability to explain findings simply",
      "Attention to data quality",
    ],
  },
  Sales: {
    resp: [
      "Find and qualify new leads",
      "Run demos and follow-ups",
      "Keep the CRM accurate",
      "Hit monthly targets",
    ],
    req: [
      "Good spoken and written English and Hindi",
      "Self-driven and organised",
      "Comfortable with rejection",
      "Any graduate",
    ],
  },
  Marketing: {
    resp: [
      "Plan and publish campaigns across channels",
      "Measure what works and double down",
      "Collaborate with product and sales",
      "Own the content calendar",
    ],
    req: [
      "Strong writing",
      "Comfort with analytics tools",
      "Curiosity about customers",
      "Ability to manage multiple projects",
    ],
  },
  Product: {
    resp: [
      "Own the roadmap for your area",
      "Write crisp specs and make trade-offs",
      "Work with design and engineering daily",
      "Review results and decide what is next",
    ],
    req: [
      "Track record of shipped products",
      "Comfort with data",
      "Strong stakeholder skills",
      "Excellent judgement",
    ],
  },
  Finance: {
    resp: [
      "Analyse transactions and exposures",
      "Prepare regulatory and management reports",
      "Flag risks early with clear evidence",
      "Partner with engineering on controls",
    ],
    req: [
      "Strong Excel and analytical skills",
      "Attention to detail",
      "Knowledge of Indian regulations is a plus",
      "Clear communication",
    ],
  },
  Operations: {
    resp: [
      "Keep daily operations running smoothly",
      "Track vendors, orders and SLAs",
      "Prepare weekly reports",
      "Suggest process improvements",
    ],
    req: [
      "Good with spreadsheets",
      "Organised and reliable",
      "Clear communication",
      "Willingness to learn quickly",
    ],
  },
  "Human Resources": {
    resp: [
      "Run end-to-end hiring for assigned roles",
      "Handle onboarding and employee queries",
      "Maintain HR records and payroll inputs",
      "Support engagement activities",
    ],
    req: [
      "Understanding of Indian labour practices",
      "Excellent interpersonal skills",
      "Discretion with sensitive information",
      "Organised",
    ],
  },
  "Customer Support": {
    resp: [
      "Reply to customers quickly and kindly",
      "Document recurring issues for the product team",
      "Meet response-time targets",
      "Escalate urgent cases correctly",
    ],
    req: [
      "Excellent communication",
      "Patience and empathy",
      "Comfort with support tools",
      "Willingness to work in shifts",
    ],
  },
};
const BENEFITS = [
  "Health insurance for you and family",
  "Flexible working hours",
  "Learning budget of ₹50,000 per year",
  "Paid time off and public holidays",
  "Quarterly team offsites",
  "Home-office setup allowance",
  "Performance bonus",
];

// ---------------------------------------------------------------- job seekers
const SEEKERS = [
  {
    fullName: "Prashant Verma",
    email: "jobseeker@hirely.dev",
    headline: "Full-stack developer | React, Node, MongoDB",
    location: "Lucknow, Uttar Pradesh",
    skills: [
      "React",
      "Node.js",
      "MongoDB",
      "Express",
      "JavaScript",
      "Tailwind CSS",
      "Redux",
      "REST",
    ],
    exp: [
      {
        title: "Software Engineer",
        company: "Gomti Digital",
        from: 30,
        to: null,
      },
      {
        title: "Intern, Web Development",
        company: "CodeNest",
        from: 38,
        to: 32,
      },
    ],
    edu: ["B.Tech", "Computer Science", "AKTU Lucknow", 2021, 2025],
  },
  {
    fullName: "Ananya Rao",
    email: "ananya.rao@hirely.dev",
    headline: "Frontend engineer who cares about accessibility",
    location: "Bengaluru, Karnataka",
    skills: [
      "React",
      "TypeScript",
      "JavaScript",
      "Redux",
      "Tailwind CSS",
      "Figma",
    ],
    exp: [
      { title: "Frontend Engineer", company: "Finlytics", from: 26, to: null },
      { title: "Junior Developer", company: "Webwise", from: 50, to: 27 },
    ],
    edu: ["B.E.", "Information Science", "RVCE", 2016, 2020],
  },
  {
    fullName: "Rahul Nair",
    email: "rahul.nair@hirely.dev",
    headline: "Backend engineer, payments and distributed systems",
    location: "Mumbai, Maharashtra",
    skills: ["Java", "Spring Boot", "PostgreSQL", "Kafka", "AWS", "Docker"],
    exp: [
      {
        title: "Senior Software Engineer",
        company: "BankStack",
        from: 40,
        to: null,
      },
      { title: "Software Engineer", company: "Infosys", from: 90, to: 41 },
    ],
    edu: ["B.Tech", "Computer Engineering", "VJTI", 2012, 2016],
  },
  {
    fullName: "Sneha Kulkarni",
    email: "sneha.kulkarni@hirely.dev",
    headline: "Product designer, 4 years in B2B SaaS",
    location: "Pune, Maharashtra",
    skills: [
      "Figma",
      "UX Research",
      "Prototyping",
      "Design Systems",
      "Typography",
    ],
    exp: [
      { title: "Product Designer", company: "Workloop", from: 24, to: null },
      { title: "UI Designer", company: "Studio Nine", from: 52, to: 25 },
    ],
    edu: ["B.Des", "Interaction Design", "MIT-ID", 2016, 2020],
  },
  {
    fullName: "Mohammed Faizan",
    email: "faizan.m@hirely.dev",
    headline: "Fresher, MERN stack, open to internships",
    location: "Lucknow, Uttar Pradesh",
    skills: ["JavaScript", "React", "Node.js", "Git", "MongoDB"],
    exp: [],
    edu: ["B.Tech", "Information Technology", "BBD University", 2021, 2025],
  },
  {
    fullName: "Priya Sharma",
    email: "priya.sharma@hirely.dev",
    headline: "Data analyst | SQL, Python, Tableau",
    location: "Delhi",
    skills: ["SQL", "Python", "Tableau", "Statistics", "Excel"],
    exp: [{ title: "Data Analyst", company: "RetailIQ", from: 28, to: null }],
    edu: ["B.Sc", "Statistics", "Delhi University", 2018, 2021],
  },
  {
    fullName: "Arjun Reddy",
    email: "arjun.reddy@hirely.dev",
    headline: "Data engineer, Airflow and AWS",
    location: "Hyderabad, Telangana",
    skills: ["Python", "Airflow", "SQL", "AWS", "Spark", "Docker"],
    exp: [
      { title: "Data Engineer", company: "Streamline", from: 44, to: null },
      { title: "Analyst", company: "Deloitte", from: 70, to: 45 },
    ],
    edu: ["B.Tech", "Electronics", "JNTU", 2014, 2018],
  },
  {
    fullName: "Kritika Bansal",
    email: "kritika.b@hirely.dev",
    headline: "Growth marketer, SEO and performance",
    location: "Gurugram, Haryana",
    skills: [
      "SEO",
      "Performance Marketing",
      "Analytics",
      "Content Strategy",
      "CRM",
    ],
    exp: [
      {
        title: "Growth Marketing Manager",
        company: "ShopEasy",
        from: 36,
        to: null,
      },
      { title: "SEO Executive", company: "Digitas", from: 66, to: 37 },
    ],
    edu: ["MBA", "Marketing", "MDI Gurgaon", 2016, 2018],
  },
  {
    fullName: "Vivek Chauhan",
    email: "vivek.chauhan@hirely.dev",
    headline: "QA engineer, automation first",
    location: "Lucknow, Uttar Pradesh",
    skills: ["Selenium", "Cypress", "JavaScript", "API Testing", "Jira"],
    exp: [{ title: "QA Engineer", company: "Techmatrix", from: 34, to: null }],
    edu: ["B.Tech", "Computer Science", "IET Lucknow", 2017, 2021],
  },
  {
    fullName: "Aditi Joshi",
    email: "aditi.joshi@hirely.dev",
    headline: "Operations associate, looking for growth",
    location: "Pune, Maharashtra",
    skills: ["Excel", "Reporting", "Vendor Management", "Communication"],
    exp: [
      {
        title: "Operations Executive",
        company: "LogiMove",
        from: 14,
        to: null,
      },
    ],
    edu: ["B.Com", "Commerce", "Fergusson College", 2018, 2021],
  },
  {
    fullName: "Dev Patel",
    email: "dev.patel@hirely.dev",
    headline: "Flutter and Firebase developer",
    location: "Ahmedabad, Gujarat",
    skills: ["Flutter", "Dart", "Firebase", "REST", "Git"],
    exp: [
      { title: "Mobile Developer", company: "AppBrew", from: 32, to: null },
    ],
    edu: ["B.E.", "Computer Engineering", "LD College", 2017, 2021],
  },
  {
    fullName: "Simran Kaur",
    email: "simran.kaur@hirely.dev",
    headline: "Content writer and brand storyteller",
    location: "Chandigarh",
    skills: [
      "Copywriting",
      "Editing",
      "SEO",
      "Brand Voice",
      "Content Strategy",
    ],
    exp: [{ title: "Content Writer", company: "Inkwell", from: 40, to: null }],
    edu: ["M.A.", "English Literature", "Panjab University", 2017, 2019],
  },
];

// ---------------------------------------------------------------- helpers
const PATH = {
  applied: ["applied"],
  viewed: ["applied", "viewed"],
  shortlisted: ["applied", "viewed", "shortlisted"],
  interview_scheduled: [
    "applied",
    "viewed",
    "shortlisted",
    "interview_scheduled",
  ],
  hired: ["applied", "viewed", "shortlisted", "interview_scheduled", "hired"],
  rejected: ["applied", "viewed", "rejected"],
};
const LABEL = {
  viewed: "was viewed",
  shortlisted: "was shortlisted",
  interview_scheduled: "has an interview scheduled",
  rejected: "was not selected",
  hired: "was accepted. Congratulations!",
};
const ANSWERS = [
  "I led a migration that moved our traffic to read replicas; the connection pool saturated first, so we added backpressure and caching.",
  "About 30 days, negotiable.",
  "Yes, I built an idempotency-key layer on top of our payment gateway and have been on-call for it for a year.",
  "Here is my portfolio: https://example.com/portfolio",
];
const HELLO = [
  "Hi! Thanks for applying. Could you share your availability this week for a short call?",
  "Hello, we liked your profile. Are you comfortable with the location and salary range listed?",
  "Thanks for applying. Quick question: can you start within 30 days?",
];
const REPLIES = [
  "Thank you! I am available Thursday or Friday afternoon.",
  "Yes, both work for me. Happy to discuss.",
  "Yes, I can join within 30 days.",
];

const log = (...a) => console.log(...a);

async function main() {
  await mongoose.connect(env.MONGODB_URI);
  const existing = await User.estimatedDocumentCount();
  if (existing > 0 && !RESET) {
    console.error(
      `\nDatabase already has ${existing} user(s). Re-run with --reset to wipe everything and re-seed:\n  npm run seed:data -- --reset\n`,
    );
    process.exit(1);
  }
  if (RESET) {
    log("Resetting all collections…");
    await Promise.all(
      mongoose.modelNames().map((m) => mongoose.model(m).deleteMany({})),
    );
  }

  // ---- admin
  const admin = await User.create({
    fullName: process.env.ADMIN_NAME || "Platform Admin",
    email: (process.env.ADMIN_EMAIL || "admin@hirely.app").toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "Admin@12345",
    role: "admin",
    isVerified: true,
  });

  // ---- recruiters + companies
  const companies = [];
  const recruiterByCompany = [];
  for (const c of COMPANIES) {
    const owner = await User.create({
      fullName: c.recruiter.fullName,
      email: c.recruiter.email,
      password: PASSWORD,
      role: "recruiter",
      isVerified: true,
      profile: { headline: `Talent lead at ${c.name}` },
      preferences: { emailNewApplicants: true },
    });
    const company = await Company.create({
      name: c.name,
      description: c.description,
      website: c.website,
      industry: c.industry,
      companySize: c.companySize,
      location: c.location,
      isVerified: c.verified,
      owner: owner._id,
      recruiters: [owner._id],
    });
    owner.company = company._id;
    await owner.save();
    if (c.second) {
      const r2 = await User.create({
        fullName: c.second.fullName,
        email: c.second.email,
        password: PASSWORD,
        role: "recruiter",
        isVerified: true,
        company: company._id,
      });
      company.recruiters.push(r2._id);
      await company.save();
    }
    companies.push(company);
    recruiterByCompany.push(owner);
  }
  log(
    `Created ${companies.length} companies (${companies.filter((c) => c.isVerified).length} verified)`,
  );

  // ---- job seekers
  const seekers = [];
  for (const s of SEEKERS) {
    seekers.push(
      await User.create({
        fullName: s.fullName,
        email: s.email,
        password: PASSWORD,
        role: "jobseeker",
        isVerified: true,
        profile: {
          headline: s.headline,
          location: s.location,
          skills: s.skills,
          bio: `${s.headline}. I enjoy building things that people actually use and learning from teammates who are better than me.`,
          experience: s.exp.map((e) => ({
            title: e.title,
            company: e.company,
            startDate: monthsAgo(e.from),
            endDate: e.to == null ? undefined : monthsAgo(e.to),
            current: e.to == null,
            description:
              "Delivered features, fixed bugs and worked closely with product and design.",
          })),
          education: [
            {
              institution: s.edu[2],
              degree: s.edu[0],
              fieldOfStudy: s.edu[1],
              startYear: s.edu[3],
              endYear: s.edu[4],
            },
          ],
          socialLinks: {
            linkedin: `https://linkedin.com/in/${s.email.split("@")[0].replace(/\./g, "-")}`,
          },
        },
      }),
    );
  }
  // real PDF resumes stored in the database (served through the authenticated /files endpoint)
  for (const [i, s] of seekers.entries()) {
    const d = SEEKERS[i];
    const data = makePdf(s.fullName, [
      d.headline,
      `${d.location}  |  ${s.email}`,
      "",
      "SKILLS",
      d.skills.join(", "),
      "",
      "EXPERIENCE",
      ...(d.exp.length
        ? d.exp.map((e) => `${e.title} at ${e.company}`)
        : ["Fresher"]),
      "",
      "EDUCATION",
      `${d.edu[0]} ${d.edu[1]}, ${d.edu[2]} (${d.edu[3]}-${d.edu[4]})`,
    ]);
    const doc = await Resume.create({
      owner: s._id,
      filename: `${s.fullName.replace(/\s+/g, "_")}_Resume.pdf`,
      size: data.length,
      data,
    });
    Object.assign(s.profile, {
      resumeUrl: resumePath(doc._id),
      resumeOriginalName: doc.filename,
      resumeSize: doc.size,
      resumeUpdatedAt: new Date(),
    });
    await s.save();
  }
  log(`Created ${seekers.length} job seekers with resumes`);

  // ---- jobs
  const jobs = [];
  for (const j of JOBS) {
    const company = companies[j.c];
    const status = j.status || "active";
    if (!company.isVerified && status === "active") continue;
    const d = DUTIES[j.category] || DUTIES.Engineering;
    const createdAt = daysFromNow(-j.ageDays);
    const job = await Job.create({
      title: j.title,
      category: j.category,
      skills: j.skills,
      experienceLevel: j.level,
      jobType: j.type,
      workMode: j.mode,
      location: j.location,
      description: `${company.name} is hiring a ${j.title} to join our ${j.category.toLowerCase()} team in ${j.location.split(",")[0]}. You will work with a small, friendly group on problems that matter to our customers, and you will have real ownership from the first month. We value clear thinking, steady delivery and kindness.`,
      responsibilities: d.resp,
      requirements: [
        ...d.req,
        `Experience with ${j.skills.slice(0, 2).join(" and ")}`,
      ],
      benefits: shuffle(BENEFITS).slice(0, 4),
      salaryRange: { min: j.min, max: j.max, currency: "INR" },
      openings: j.openings,
      deadline: daysFromNow(j.dl),
      status,
      viewsCount: status === "draft" ? 0 : between(25, 420),
      company: company._id,
      postedBy: recruiterByCompany[j.c]._id,
      screeningQuestions: j.questions || [],
      followersNotified: status === "active",
      createdAt,
      updatedAt: createdAt,
    });
    jobs.push(job);
  }
  log(`Created ${jobs.length} jobs`);

  // ---- moderation demo: one flagged job with three reports
  const flagTarget = jobs.find((j) => j.title === "Part-time Copywriter");
  if (flagTarget) {
    const f = await Job.findById(flagTarget._id).select("+reports");
    f.reports = [
      {
        user: seekers[2]._id,
        reason: "Asks candidates to pay for a writing test",
      },
      {
        user: seekers[5]._id,
        reason: "Salary looks misleading for the workload",
      },
      { user: seekers[8]._id, reason: "Seems like a duplicate posting" },
    ];
    f.reportsCount = 3;
    f.isFlagged = true;
    await f.save();
  }

  // ---- applications, notifications, messages
  const notifications = [];
  const threadsToMake = [];
  let appCount = 0;
  const publicJobs = jobs.filter((j) => j.status !== "draft");
  for (const job of publicJobs) {
    const jobDef = JOBS.find((x) => x.title === job.title);
    const scored = seekers
      .map((s) => ({
        s,
        score:
          s.profile.skills.filter((k) =>
            job.skills.map((x) => x.toLowerCase()).includes(k.toLowerCase()),
          ).length +
          rnd() * 0.9,
      }))
      .sort((a, b) => b.score - a.score);
    const n = job.status === "closed" ? between(4, 7) : between(1, 6);
    const recruiter = recruiterByCompany[jobDef.c];
    for (const { s } of scored.slice(0, n)) {
      const status =
        job.status === "closed"
          ? weighted([
              ["hired", 2],
              ["rejected", 4],
              ["interview_scheduled", 1],
              ["shortlisted", 1],
            ])
          : weighted([
              ["applied", 4],
              ["viewed", 3],
              ["shortlisted", 3],
              ["interview_scheduled", 2],
              ["rejected", 3],
              ["hired", 0.4],
            ]);
      const created = new Date(
        job.createdAt.getTime() +
          rnd() * (Date.now() - job.createdAt.getTime()) * 0.9,
      );
      const history = PATH[status].map((st, i, arr) => ({
        status: st,
        updatedAt: new Date(
          created.getTime() +
            (i * (Date.now() - created.getTime())) / (arr.length + 1),
        ),
      }));
      const interviewDone = ["interview_scheduled", "hired"].includes(status);
      const app = await Application.create({
        job: job._id,
        applicant: s._id,
        resumeUrl: s.profile.resumeUrl,
        status,
        statusHistory: history,
        createdAt: created,
        updatedAt: history.at(-1).updatedAt,
        coverLetter: `Hello team, I am excited about the ${job.title} role at ${companies[jobDef.c].name}. My experience with ${job.skills.slice(0, 2).join(" and ")} fits what you describe, and I would love to contribute.`,
        answers: (job.screeningQuestions || []).map((q, i) => ({
          question: q.question,
          answer: ANSWERS[(i + appCount) % ANSWERS.length],
        })),
        rating: ["applied"].includes(status) ? 0 : between(2, 5),
        recruiterNotes:
          status === "applied"
            ? ""
            : pick([
                "Strong portfolio, follow up on salary expectations.",
                "Good communication. Check references.",
                "Skills match, slightly junior for the level.",
                "Great culture fit in first call.",
              ]),
        ...(interviewDone && {
          interviewDetails: {
            date:
              status === "hired"
                ? daysFromNow(-between(3, 12))
                : daysFromNow(between(1, 9)),
            time: pick(["10:30", "11:00", "14:00", "15:30", "17:00"]),
            meetingLink: "https://meet.google.com/hir-ely-demo",
            notes:
              "Technical round followed by a conversation with the hiring manager.",
          },
        }),
      });
      appCount += 1;
      notifications.push({
        recipient: recruiter._id,
        sender: s._id,
        type: "new_applicant",
        message: `${s.fullName} applied for ${job.title}`,
        link: `/recruiter/jobs/${job._id}/applicants`,
        isRead: rnd() > 0.4,
        createdAt: created,
        updatedAt: created,
      });
      if (status !== "applied") {
        const isInterview = status === "interview_scheduled";
        notifications.push({
          recipient: s._id,
          sender: recruiter._id,
          type: isInterview ? "interview" : "application_update",
          link: "/applications",
          isRead: rnd() > 0.5,
          message: isInterview
            ? `Interview for ${job.title} at ${companies[jobDef.c].name}: ${app.interviewDetails.date.toDateString()}, ${app.interviewDetails.time}`
            : `Your application for ${job.title} ${LABEL[status] || `is now ${status}`}`,
          createdAt: history.at(-1).updatedAt,
          updatedAt: history.at(-1).updatedAt,
        });
      }
      if (
        ["shortlisted", "interview_scheduled"].includes(status) &&
        rnd() > 0.35
      )
        threadsToMake.push({ app, recruiter, seeker: s });
    }
  }
  await Notification.insertMany(notifications);

  // conversations (some replied, some waiting, some unread)
  let msgCount = 0;
  for (const { app, recruiter, seeker } of threadsToMake) {
    const t0 = new Date(Date.now() - between(1, 5) * 864e5);
    const msgs = [
      {
        application: app._id,
        sender: recruiter._id,
        recipient: seeker._id,
        body: pick(HELLO),
        createdAt: t0,
        readAt: rnd() > 0.4 ? new Date(t0.getTime() + 36e5) : undefined,
      },
    ];
    if (msgs[0].readAt && rnd() > 0.4)
      msgs.push({
        application: app._id,
        sender: seeker._id,
        recipient: recruiter._id,
        body: pick(REPLIES),
        createdAt: new Date(t0.getTime() + 2 * 36e5),
        readAt: rnd() > 0.5 ? new Date() : undefined,
      });
    await Message.insertMany(msgs);
    msgCount += msgs.length;
  }

  // ---- saved jobs, follows, alerts, and a demo account's extras
  const live = jobs.filter((j) => j.status === "active");
  for (const s of seekers) {
    s.savedJobs = shuffle(live)
      .slice(0, between(2, 5))
      .map((j) => j._id);
    s.followedCompanies = shuffle(companies.filter((c) => c.isVerified))
      .slice(0, between(1, 3))
      .map((c) => c._id);
    if (rnd() > 0.5)
      s.jobAlerts = {
        keywords: s.profile.skills.slice(0, 2),
        location: s.profile.location.split(",")[0],
        frequency: pick(["daily", "weekly"]),
      };
    await s.save();
  }
  await User.updateOne(
    { _id: seekers[0]._id },
    {
      jobAlerts: {
        keywords: ["react", "node.js"],
        location: "",
        frequency: "daily",
      },
    },
  );

  // ---- admin extras: pending-company notification + a few audit entries
  const pending = companies.find((c) => !c.isVerified);
  await Notification.create({
    recipient: admin._id,
    sender: recruiterByCompany[companies.indexOf(pending)]._id,
    type: "system",
    message: `${pending.name} is waiting for verification`,
    link: "/admin/companies",
  });
  await AuditLog.insertMany([
    {
      actor: admin._id,
      action: "company.verify",
      targetType: "company",
      targetId: companies[0]._id,
      summary: `Verified ${companies[0].name}`,
      createdAt: daysFromNow(-20),
    },
    {
      actor: admin._id,
      action: "company.verify",
      targetType: "company",
      targetId: companies[2]._id,
      summary: `Verified ${companies[2].name}`,
      createdAt: daysFromNow(-14),
    },
    {
      actor: admin._id,
      action: "job.remove",
      targetType: "job",
      summary: 'Removed job "Earn from home, no experience" (spam)',
      createdAt: daysFromNow(-6),
    },
  ]);

  await Promise.all(
    mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()),
  );

  const counts = await Promise.all([
    Job.countDocuments({ status: "active" }),
    Job.countDocuments({ status: "draft" }),
    Job.countDocuments({ status: "closed" }),
    Application.countDocuments(),
  ]);
  log(
    `\nSeeded: ${counts[0]} active / ${counts[1]} draft / ${counts[2]} closed jobs, ${counts[3]} applications, ${notifications.length + 1} notifications, ${msgCount} messages.\n`,
  );
  log("Login credentials (password for demo accounts: " + PASSWORD + ")");
  log(
    "  Admin       ",
    admin.email,
    " / ",
    process.env.ADMIN_PASSWORD || "Admin@12345",
  );
  log(
    "  Job seeker  ",
    SEEKERS[0].email,
    " (rich demo profile)  + ",
    SEEKERS.length - 1,
    "more",
  );
  log(
    "  Recruiter   ",
    COMPANIES[0].recruiter.email,
    " (Nimbus Labs, verified, many applicants)",
  );
  log(
    "  Recruiter   ",
    COMPANIES[7].recruiter.email,
    " (Zenith Robotics, UNVERIFIED: publishing locked)",
  );
  log(
    "  Other recruiters:",
    COMPANIES.slice(1, 7)
      .map((c) => c.recruiter.email)
      .join(", "),
  );
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error("Seed failed:", e);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});

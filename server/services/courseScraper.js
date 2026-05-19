import * as cheerio from "cheerio";
import { v4 as uuid } from "uuid";
import { scrapeCourse as scrapeMicrosoftLearnCourse } from "./microsoftLearn.js";

const MINUTE_PATTERN = /(\d+(?:\.\d+)?)\s*(?:min|minute|minutes|hr|hour|hours)/gi;
const SECTION_PATTERNS = [
  /\bweek\s+\d+\b/i,
  /\bmodule\s+\d+\b/i,
  /\bsection\s+\d+\b/i,
  /\bpart\s+\d+\b/i,
  /\bproject\b/i,
  /\bcapstone\b/i
];
const UDEMY_AI_PRODUCTION_MODULES = [
  { title: "Week 1 / Day 1 - Instant AI Deployment: Your First Production App on Vercel in Minutes", duration: "13:49" },
  { title: "Week 1 / Day 1 - From Zero to Live: Deploying Your First AI-Powered SaaS on Vercel", duration: "6:29" },
  { title: "Week 1 / Day 1 - From AI Concepts to Cloud Deployment: Navigating the DevOps Landscape", duration: "10:03" },
  { title: "Week 1 / Day 1 - Course Overview: Building Production AI Systems Across 4 Weeks", duration: "8:20" },
  { title: "Week 1 / Day 1 - Deploy Your First Live AI App with OpenAI and Vercel Integration", duration: "12:28" },
  { title: "Week 1 / Day 1 - Managing API Costs and Environment Setup for Production AI Systems", duration: "11:57" },
  { title: "Week 1 / Day 1 - Course Expectations and Community Support for Production AI", duration: "6:02" },
  { title: "Week 1 / Day 2 - Building Full-Stack AI Apps: Frontend-Backend Architecture for LLMs", duration: "7:36" },
  { title: "Week 1 / Day 2 - Building Full-Stack AI Apps with React, FastAPI, and NextJS", duration: "12:39" },
  { title: "Week 1 / Day 2 - Building Your First Full-Stack AI SaaS with NextJS and FastAPI", duration: "10:21" },
  { title: "Week 1 / Day 2 - Building Your First FastAPI Backend for Production LLM Deployment", duration: "9:13" },
  { title: "Week 1 / Day 2 - Deploying Full-Stack AI Apps with Next.js Frontend and FastAPI Backend", duration: "10:42" },
  { title: "Week 1 / Day 2 - Adding Real-Time Streaming and Professional UI to Your LLM App", duration: "10:17" },
  { title: "Week 1 / Day 3 - Adding User Authentication to Your Production AI Application", duration: "11:15" },
  { title: "Week 1 / Day 3 - Adding User Authentication to Production AI Apps with Clerk", duration: "9:20" },
  { title: "Week 1 / Day 3 - Adding Subscription Billing to Your Production AI SaaS Application", duration: "7:11" },
  { title: "Week 1 / Day 3 - Adding Authentication and Billing to Production AI Applications", duration: "10:51" },
  { title: "Week 1 / Day 4 - Building Your First Commercial AI App: From Prototype to Business", duration: "6:07" },
  { title: "Week 1 / Day 4 - Building Healthcare AI Apps with FastAPI and Structured Prompts", duration: "7:39" },
  { title: "Week 1 / Day 4 - Deploying Your Complete AI Healthcare App to Production on Vercel", duration: "5:59" },
  { title: "Week 1 / Day 4 - Building a Production Healthcare AI SaaS with Streaming LLMs", duration: "5:29" },
  { title: "Week 1 / Day 5 - AWS Setup and IAM for Production AI: Your First Cloud Deployment", duration: "10:57" },
  { title: "Week 1 / Day 5 - Setting Up AWS Cost Monitoring for Production AI Deployments", duration: "8:25" },
  { title: "Week 1 / Day 5 - Setting Up Secure IAM Users for Production AI Deployments on AWS", duration: "10:28" },
  { title: "Week 1 / Day 5 - Containerizing AI Apps with Docker for Cloud Deployment", duration: "10:08" },
  { title: "Week 1 / Day 5 - Migrating Your AI App from Vercel to AWS for Production Scale", duration: "8:55" },
  { title: "Week 1 / Day 5 - Containerizing Your AI App: Docker Images for Production Deployment", duration: "9:00" },
  { title: "Week 1 / Day 5 - Deploying Dockerized AI Apps to AWS with ECR and App Runner", duration: "11:51" },
  { title: "Week 1 / Day 5 - Deploying Your AI App Live on AWS App Runner with Auto-Scaling", duration: "5:29" },
  { title: "Week 1 / Day 5 - From Vercel to AWS: Deploying Production LLM Apps at Scale", duration: "5:38" },
  { title: "Week 2 / Day 1 - AWS Foundations for Production AI: From Console to Infrastructure", duration: "12:32" },
  { title: "Week 2 / Day 1 - Cloud Deployment Architectures for Production AI Applications", duration: "7:49" },
  { title: "Week 2 / Day 1 - AWS Cloud Components for Production AI: S3, Lambda, and Bedrock", duration: "6:38" },
  { title: "Week 2 / Day 1 - Building Your Digital Twin: AWS Lambda + Bedrock Architecture Setup", duration: "10:48" },
  { title: "Week 2 / Day 1 - Building Your AI Digital Twin: Production Setup with NextJS App Router", duration: "10:40" },
  { title: "Week 2 / Day 1 - Building Your First Full-Stack AI App with FastAPI and React", duration: "11:07" },
  { title: "Week 2 / Day 1 - Building Conversational Memory for Production AI Chat Applications", duration: "4:58" },
  { title: "Week 2 / Day 2 - Building Production-Ready AI Agents with AWS Lambda and S3", duration: "12:25" },
  { title: "Week 2 / Day 2 - Migrating AI Chat Apps from Local Storage to AWS S3 and Lambda", duration: "10:54" },
  { title: "Week 2 / Day 2 - Deploying Your First Production LLM API on AWS Lambda", duration: "9:43" },
  { title: "Week 2 / Day 2 - Configuring AWS Lambda and S3 for Production LLM Memory Storage", duration: "8:04" },
  { title: "Week 2 / Day 2 - Setting Up S3 Buckets and API Gateway for Production AI Apps", duration: "13:08" },
  { title: "Week 2 / Day 2 - Deploying AI Frontend Through CloudFront for Global Distribution", duration: "9:33" },
  { title: "Week 2 / Day 2 - Testing Your Live AI Agent and Configuring CORS for Production", duration: "6:02" },
  { title: "Week 2 / Day 3 - Setting Up Amazon Bedrock for Production LLM Deployment on AWS", duration: "10:00" },
  { title: "Week 2 / Day 3 - Migrating from OpenAI to AWS Bedrock for Cost-Effective LLM Deployment", duration: "9:26" },
  { title: "Week 2 / Day 3 - Deploying Bedrock LLMs to AWS Lambda and Testing Production APIs", duration: "5:21" },
  { title: "Week 2 / Day 3 - Monitoring Production AI with CloudWatch and Bedrock Metrics", duration: "8:09" },
  { title: "Week 2 / Day 4 - Infrastructure as Code for AI: Deploying LLM Apps with Terraform", duration: "12:34" },
  { title: "Week 2 / Day 4 - Infrastructure as Code: Automating AI Deployments with Terraform", duration: "12:39" },
  { title: "Week 2 / Day 4 - Automating AI Deployments with Terraform and Shell Scripts", duration: "9:42" },
  { title: "Week 2 / Day 4 - Automating Full-Stack AI Deployment with Terraform and AWS", duration: "8:34" },
  { title: "Week 2 / Day 4 - Multi-Environment AI Deployments: Dev, Test, and Production Setup", duration: "11:13" },
  { title: "Week 2 / Day 4 - Testing Production AI Deployments and Terraform Cleanup Workflows", duration: "9:24" },
  { title: "Week 2 / Day 5 - Automating AI Infrastructure Deployments with GitHub Actions CI/CD", duration: "9:15" },
  { title: "Week 2 / Day 5 - Setting Up Git and GitHub Actions for AI Production Deployments", duration: "10:24" },
  { title: "Week 2 / Day 5 - Setting Up GitHub Actions for Automated AI Model Deployment", duration: "9:50" },
  { title: "Week 2 / Day 5 - Setting Up GitHub Actions for Automated AI Infrastructure Deployment", duration: "8:40" },
  { title: "Week 2 / Day 5 - Setting Up GitHub Actions for Automated AI Agent Deployments", duration: "9:20" },
  { title: "Week 2 / Day 5 - Live CI/CD Pipeline Deploy: From Git Push to Production AI Agent", duration: "11:57" },
  { title: "Week 2 / Day 5 - Automated CI/CD Pipelines for Production AI Apps with Git Deploy", duration: "8:00" },
  { title: "Week 2 / Day 5 - Resource Management and Cost Control for Production AI Systems", duration: "12:35" },
  { title: "Week 3 / Day 1 - Multi-Cloud AI Deployment: Azure, GCP & Cybersecurity Agent Setup", duration: "11:38" },
  { title: "Week 3 / Day 1 - Building AI Security Agents with MCP Servers and Semgrep Integration", duration: "10:13" },
  { title: "Week 3 / Day 1 - Containerizing AI Agents with Docker for Cloud Deployment", duration: "11:30" },
  { title: "Week 3 / Day 1 - Setting Up Azure Infrastructure for Production AI Container Deployment", duration: "10:18" },
  { title: "Week 3 / Day 1 - Deploying AI Apps to Azure with Terraform Infrastructure as Code", duration: "10:15" },
  { title: "Week 3 / Day 1 - Deploying AI Agents with MCP Servers to Azure Container Apps", duration: "9:51" },
  { title: "Week 3 / Day 2 - Setting Up GCP Infrastructure for Production AI Agent Deployment", duration: "10:19" },
  { title: "Week 3 / Day 2 - Setting Up Google Cloud CLI for Production AI Container Deployment", duration: "3:04" },
  { title: "Week 3 / Day 2 - Deploying AI Agents to GCP Cloud Run with Terraform Infrastructure", duration: "7:24" },
  { title: "Week 3 / Day 2 - Deploying AI Agents Across GCP and Azure with Container Services", duration: "10:54" },
  { title: "Week 3 / Day 3 - Building ALEX: Multi-Agent Financial AI System on AWS Infrastructure", duration: "13:44" },
  { title: "Week 3 / Day 3 - Setting Up AWS Permissions and SageMaker for Production AI Agents", duration: "9:47" },
  { title: "Week 3 / Day 3 - SageMaker vs Bedrock: Deploying Custom AI Models in Production", duration: "8:28" },
  { title: "Week 3 / Day 3 - Deploying SageMaker Embedding Models for Production RAG Systems", duration: "9:55" },
  { title: "Week 3 / Day 3 - Exploring SageMaker AI's Full Platform for Production ML Workflows", duration: "2:41" },
  { title: "Week 3 / Day 4 - Building Vector Data Pipelines with SageMaker and S3 for AI Memory", duration: "8:01" },
  { title: "Week 3 / Day 4 - Building Cost-Effective Vector Storage with S3 and Lambda Ingestion", duration: "6:46" },
  { title: "Week 3 / Day 4 - Testing Your AWS Lambda Vector Ingest Pipeline End-to-End", duration: "6:01" },
  { title: "Week 3 / Day 5 - Building AI Research Agents with MCP Servers and Data Pipelines", duration: "5:24" },
  { title: "Week 3 / Day 5 - Building AI Research Agents with Bedrock and OpenAI SDK on AWS", duration: "8:17" },
  { title: "Week 3 / Day 5 - Deploying AI Research Agents with Docker, ECR, and App Runner", duration: "9:45" },
  { title: "Week 3 / Day 5 - Testing End-to-End AI Agent Workflows from Research to Vector Storage", duration: "8:22" },
  { title: "Week 3 / Day 5 - Automating AI Agent Workflows with AWS EventBridge Scheduling", duration: "9:26" },
  { title: "Week 3 / Day 5 - Week 3 Wrap-Up: Assignment Options & Production AI Next Steps", duration: "8:39" },
  { title: "Week 3 - Additional lecture from expanded course content", duration: "7:00" },
  { title: "Week 4 / Day 1 - Multi-Agent vs Single-Agent Architectures for Production AI Systems", duration: "6:57" },
  { title: "Week 4 / Day 1 - Building Multi-Agent Financial AI: Database Architecture & AWS Setup", duration: "9:28" },
  { title: "Week 4 / Day 1 - Database Architecture for Production AI: Aurora Serverless for LLM Apps", duration: "2:45" },
  { title: "Week 4 / Day 1 - Setting Up Aurora Serverless Database for Multi-Agent AI Systems", duration: "10:06" },
  { title: "Week 4 / Day 1 - Setting Up Aurora Database Infrastructure for Production AI Apps", duration: "6:17" },
  { title: "Week 4 / Day 1 - Setting Up Production Database Architecture for AI Agent Systems", duration: "5:39" },
  { title: "Week 4 / Day 2 - Building Multi-Agent Financial AI Systems with Context Engineering", duration: "8:30" },
  { title: "Week 4 / Day 2 - Setting Up AWS Bedrock Models and Enterprise APIs for AI Agents", duration: "7:14" },
  { title: "Week 4 / Day 2 - Exploring Multi-Agent Architecture: Tools and Structured Outputs", duration: "5:05" },
  { title: "Week 4 / Day 2 - Building Multi-Agent Financial Systems: Code Review and Architecture", duration: "11:52" },
  { title: "Week 4 / Day 2 - Testing Multi-Agent Systems Locally Before Lambda Deployment", duration: "13:10" },
  { title: "Week 4 / Day 2 - Packaging and Deploying Multi-Agent AI Systems to AWS Lambda", duration: "11:58" },
  { title: "Week 4 / Day 2 - End-to-End Testing of Multi-Agent Systems on AWS Lambda", duration: "4:07" },
  { title: "Week 4 / Day 3 - Building the Frontend for Your Production AI Agent System", duration: "8:21" },
  { title: "Week 4 / Day 3 - Running Full-Stack AI Apps Locally Before Production Deployment", duration: "7:02" },
  { title: "Week 4 / Day 3 - When AI Code Generation Works vs Fails in Production Apps", duration: "10:04" },
  { title: "Week 4 / Day 3 - Deploying AI-Generated APIs to Production with AWS Lambda & Terraform", duration: "7:21" },
  { title: "Week 4 / Day 3 - Testing Your Multi-Agent Financial AI System Live in Production", duration: "8:41" },
  { title: "Week 4 / Day 4 - Enterprise-Grade AI: Monitoring, Security & Observability at Scale", duration: "9:18" },
  { title: "Week 4 / Day 4 - Enterprise-Grade AI: Scaling, Security, and Monitoring for Production", duration: "12:06" },
  { title: "Week 4 / Day 4 - Monitoring AI Agents in Production with CloudWatch and Dashboards", duration: "12:07" },
  { title: "Week 4 / Day 4 - Monitoring AI Systems and Building Guardrails for Production Agents", duration: "12:58" },
  { title: "Week 4 / Day 4 - Advanced LLM Observability with Langfuse and Production Guardrails", duration: "10:02" },
  { title: "Week 4 / Day 4 - LLM-as-a-Judge Pattern with Langfuse Observability in Production", duration: "11:23" },
  { title: "Week 4 / Day 4 - Real-Time Agent Monitoring and the Security Risks of Production AI", duration: "9:36" },
  { title: "Week 4 / Day 4 - Securing AI Agents Against Prompt Injection in Production Systems", duration: "8:52" },
  { title: "Week 4 / Day 4 - Capstone Assignment: Taking Your AI Financial Agent to Market", duration: "6:50" },
  { title: "Week 4 / Day 5 - Enterprise AI Guardrails and Wrapping Your Production Agent System", duration: "6:55" },
  { title: "Week 4 / Day 5 - Agent Platforms vs Custom Deployment: When to Use Managed Solutions", duration: "10:17" },
  { title: "Week 4 / Day 5 - Building Production AI Agents with Amazon Bedrock AgentCore", duration: "11:16" },
  { title: "Week 4 / Day 5 - Setting Up AWS Bedrock Agent Core for Production AI Deployments", duration: "7:22" },
  { title: "Week 4 / Day 5 - Building and Deploying Your First AI Agent to AWS in Minutes", duration: "10:21" },
  { title: "Week 4 / Day 5 - Building Production AI Agents with Loop-Based Reasoning Systems", duration: "12:04" },
  { title: "Week 4 / Day 5 - Adding Code Execution Tools and Observability to AWS Bedrock Agents", duration: "8:59" },
  { title: "Week 4 / Day 5 - Course Wrap-Up: From Zero to Production AI Expert in 4 Weeks", duration: "8:53" }
];
const KNOWN_COURSES = {
  "academy.uipath.com/learning-plans/rpa-citizen-developer-foundation-v202110": {
    title: "RPA Citizen Developer Foundation (v2021.10)",
    overview: "Learn the foundations of building attended automations with UiPath StudioX from a citizen developer perspective.",
    minutes: 885,
    modules: [
      { title: "Pre-Training Survey", minutes: 20 },
      { title: "Build Your First Automation with Studio (v2021.10)", minutes: 140 },
      { title: "Build Your First Automation with Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "Get Started with the Citizen Developer Journey (v2021.10)", minutes: 50 },
      { title: "Get Started with the Citizen Developer Journey (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "File and Folder Automation in Studio (v2021.10)", minutes: 50 },
      { title: "File and Folder Automation in Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "User Interface Automation in Studio (v2021.10)", minutes: 110 },
      { title: "User Interface Automation in Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "Decisions, Iterations, and Scenarios in Studio (v2021.10)", minutes: 110 },
      { title: "Decisions, Iterations, and Scenarios in Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "How to Handle Errors in Studio (v2021.10)", minutes: 70 },
      { title: "How to Handle Errors in Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "Email Automation in Studio (v2021.10)", minutes: 50 },
      { title: "Email Automation in Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "Microsoft Excel Automation in Studio (v2021.10)", minutes: 150 },
      { title: "Microsoft Excel Automation in Studio (v2021.10) - Feedback Survey", minutes: 15 },
      { title: "RPA Citizen Developer Foundation (v2021.10) - Assessment", minutes: 15 }
    ]
  },
  "www.udemy.com/course/generative-and-agentic-ai-in-production": {
    title: "AI Engineer Production Track: Deploy LLMs & Agents at Scale",
    overview: "Build and deploy production-grade generative and agentic AI systems across Vercel, AWS, GCP, and Azure.",
    minutes: 1118,
    modules: UDEMY_AI_PRODUCTION_MODULES
  }
};

export async function scrapeCourse(url) {
  const parsedUrl = new URL(url);
  if (parsedUrl.hostname === "learn.microsoft.com") {
    return scrapeMicrosoftLearnCourse(url);
  }
  return scrapeGenericCourse(url);
}

async function scrapeGenericCourse(url) {
  const knownCourse = getKnownCourse(url);
  if (knownCourse) return toKnownCourse(url, knownCourse);

  const html = await fetchText(url);
  const $ = cheerio.load(html);
  const title = getTitle($, url);
  const overview = getOverview($);
  const pageText = cleanText($("body").text());
  const durationMinutes = parseMinutes(`${overview} ${pageText}`);
  const modules = collectProviderModules($, url).slice(0, 80);
  const normalizedModules = modules.length
    ? modules
    : [
        {
          id: uuid(),
          title,
          url,
          overview,
          minutes: Math.max(30, durationMinutes || 60),
          topics: [],
          resources: [],
          status: "not-started"
        }
      ];
  const totalMinutes = durationMinutes || normalizedModules.reduce((sum, module) => sum + Number(module.minutes || 0), 0);

  return {
    id: uuid(),
    title,
    url,
    overview,
    minutes: totalMinutes,
    learningPaths: [
      {
        id: uuid(),
        title,
        url,
        overview,
        minutes: totalMinutes,
        modules: normalizedModules,
        resources: [],
        status: "not-started"
      }
    ],
    modules: [],
    resources: [],
    status: "not-started"
  };
}

function getKnownCourse(url) {
  const parsedUrl = new URL(url);
  const key = `${parsedUrl.hostname}${parsedUrl.pathname.replace(/\/$/, "")}`.toLowerCase();
  return KNOWN_COURSES[key];
}

function toKnownCourse(url, course) {
  const moduleMinutes = Math.max(30, Math.round((course.minutes || 60) / Math.max(1, course.modules.length)));
  const modules = course.modules.map((module) => {
    if (typeof module === "string") return toModule(module, url, "", moduleMinutes);
    return toModule(module.title, url, "", module.minutes || parseDuration(module.duration) || moduleMinutes);
  });
  return {
    id: uuid(),
    title: course.title,
    url,
    overview: course.overview,
    minutes: course.minutes,
    learningPaths: [
      {
        id: uuid(),
        title: course.title,
        url,
        overview: course.overview,
        minutes: course.minutes,
        modules,
        resources: [],
        status: "not-started"
      }
    ],
    modules: [],
    resources: [],
    status: "not-started"
  };
}

function collectProviderModules($, url) {
  const hostname = new URL(url).hostname;
  if (/udemy\.com$/i.test(hostname)) {
    const udemyModules = collectUdemyModules($, url);
    if (udemyModules.length) return udemyModules;
  }

  return collectHeadingModules($, url);
}

function collectUdemyModules($, url) {
  const descriptionHtml = $("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || "";
  const description = cheerio.load(descriptionHtml);
  const paragraphs = description("p, li")
    .toArray()
    .map((element) => cleanText(description(element).text()))
    .filter(Boolean);
  const modules = [];

  for (let index = 0; index < paragraphs.length; index += 1) {
    const label = paragraphs[index];
    if (!/^(week\s+\d+|capstone project|project)$/i.test(label)) continue;

    const title = paragraphs.slice(index + 1, index + 4).find((candidate) => candidate && !/^(project|capstone project)$/i.test(candidate));
    if (title) {
      modules.push(toModule(`${label}: ${title}`, url, title));
    }
  }

  return modules.filter(uniqueByTitle());
}

function collectHeadingModules($, url) {
  const candidates = $("h2, h3, h4, [class*='module'], [class*='lesson'], [class*='section'], [class*='curriculum']")
    .toArray()
    .map((element) => cleanText($(element).text()))
    .filter((text) => text.length >= 8 && text.length <= 180)
    .filter((text) => SECTION_PATTERNS.some((pattern) => pattern.test(text)))
    .filter((text) => !/login|sign up|privacy|cookie|language|navigation/i.test(text));

  return candidates.filter(uniqueText()).slice(0, 40).map((title) => toModule(title, url));
}

function toModule(title, url, overview = "", fallbackMinutes = 60) {
  const minutes = parseMinutes(title) || fallbackMinutes;
  return {
    id: uuid(),
    title,
    url,
    overview,
    minutes,
    topics: [],
    resources: [],
    status: "not-started"
  };
}

function getTitle($, url) {
  return cleanText(
    $("meta[property='og:title']").attr("content") ||
      $("meta[name='twitter:title']").attr("content") ||
      $("h1").first().text() ||
      $("title").first().text() ||
      new URL(url).hostname
  );
}

function getOverview($) {
  const raw = $("meta[name='description']").attr("content") || $("meta[property='og:description']").attr("content") || $("main p").first().text();
  return cleanText(cheerio.load(raw || "").text() || raw || "");
}

function parseMinutes(text) {
  let total = 0;
  for (const match of text.matchAll(MINUTE_PATTERN)) {
    const value = Number(match[1]);
    const unit = match[0].toLowerCase();
    total += unit.includes("hr") || unit.includes("hour") ? value * 60 : value;
  }
  return Math.round(total);
}

function parseDuration(value = "") {
  const parts = String(value).split(":").map(Number);
  if (parts.length !== 2 || parts.some((part) => !Number.isFinite(part))) return 0;
  return parts[0] + parts[1] / 60;
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      accept: "text/html,application/xhtml+xml",
      "accept-language": "en-US,en;q=0.9",
      "user-agent": "learn-plan-dashboard/0.1"
    }
  });
  if (!response.ok) {
    throw new Error(`Learning provider returned ${response.status} for ${url}`);
  }
  return response.text();
}

function cleanText(value = "") {
  return value.replace(/\\u003c/gi, "<").replace(/\\u003e/gi, ">").replace(/\\u0026/gi, "&").replace(/\s+/g, " ").trim();
}

function uniqueByTitle() {
  const seen = new Set();
  return (item) => {
    const key = item.title.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}

function uniqueText() {
  const seen = new Set();
  return (text) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}

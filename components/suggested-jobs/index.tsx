"use client";

import { useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import Image from "next/image";
import Link from "next/link";
import { analyzedResumeAtom } from "@/atoms/resumeAtom";

interface JobSuggestion {
  title: string;
  reason: string;
}

interface JobSearchResult {
  jobs: JobSuggestion[];
  location: string;
}

const plainText = (value: string): string =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

const isJobSearchResult = (value: unknown): value is JobSearchResult =>
  typeof value === "object" &&
  value !== null &&
  "location" in value &&
  typeof value.location === "string" &&
  "jobs" in value &&
  Array.isArray(value.jobs) &&
  value.jobs.every(
    (job: unknown) =>
      typeof job === "object" &&
      job !== null &&
      "title" in job &&
      typeof job.title === "string" &&
      "reason" in job &&
      typeof job.reason === "string"
  );

const SuggestedJobsIndex = () => {
  const resume = useAtomValue(analyzedResumeAtom);
  const [result, setResult] = useState<JobSearchResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!resume) return;

    const controller = new AbortController();
    const loadSuggestions = async () => {
      try {
        const response = await fetch("/api/suggested-jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            position: resume.position,
            location: resume.location,
            summary: plainText(resume.summary).slice(0, 300),
            skills: resume.skills
              .map((skill) => skill.name)
              .filter(Boolean)
              .slice(0, 12),
            experience: resume.experiences
              .filter((experience) => experience.title)
              .slice(0, 3)
              .map((experience) => ({
                title: experience.title,
                description: plainText(experience.description).slice(0, 160),
              })),
          }),
        });

        const data: unknown = await response.json();
        if (!response.ok) {
          const message =
            typeof data === "object" &&
            data !== null &&
            "error" in data &&
            typeof data.error === "string"
              ? data.error
              : "Failed to suggest jobs";
          throw new Error(message);
        }
        if (!isJobSearchResult(data)) {
          throw new Error("Invalid job suggestions response");
        }

        setResult(data);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Suggested jobs request failed:", requestError);
        setError("Could not load job suggestions. Please try again.");
      }
    };

    void loadSuggestions();
    return () => controller.abort();
  }, [resume]);

  if (!resume) {
    return (
      <div className="p-8 text-center">
        <p className="mb-4 text-lg text-gray-700">
          Run an ATS analysis first to get job suggestions based on your resume.
        </p>
        <Link
          href="/resume-editor"
          className="font-semibold text-orange-600 hover:text-orange-700"
        >
          Go to resume editor
        </Link>
      </div>
    );
  }

  return (
    <main className="min-h-screen p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex justify-center">
          <Link href="/">
            <Image
              src="/images/logo-black.png"
              width={150}
              height={150}
              priority
              alt="Resume Spark"
              className="mb-6"
            />
          </Link>
        </div>

        <h1 className="mb-3 text-center text-4xl font-extrabold text-orange-600">
          Suggested jobs for you
        </h1>
        <p className="mb-8 text-center text-gray-600">
          Matched to your resume. Search live openings on your preferred job
          board
          {resume.location ? ` near ${resume.location}` : ""}.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-center text-red-700"
          >
            {error}
          </div>
        )}

        {!error && !result && (
          <p className="py-12 text-center text-gray-600" aria-live="polite">
            Finding roles that match your resume...
          </p>
        )}

        {result && (
          <div className="space-y-5">
            {result.jobs.map((job, index) => {
              const query = encodeURIComponent(job.title);
              const location = encodeURIComponent(
                result.location || "Remote"
              );
              const searches = [
                {
                  name: "LinkedIn",
                  href: `https://www.linkedin.com/jobs/search/?keywords=${query}&location=${location}`,
                },
                {
                  name: "Indeed",
                  href: `https://www.indeed.com/jobs?q=${query}&l=${location}`,
                },
                {
                  name: "Google Jobs",
                  href: `https://www.google.com/search?q=${encodeURIComponent(
                    `${job.title} jobs ${result.location || "remote"}`
                  )}`,
                },
              ];

              return (
                <article
                  key={`${job.title}-${index}`}
                  className="rounded-xl border border-orange-100 bg-white/80 p-5 shadow-sm md:p-6"
                >
                  <h2 className="text-xl font-bold text-gray-900">
                    {job.title}
                  </h2>
                  <p className="mt-2 text-gray-600">{job.reason}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {searches.map((search) => (
                      <a
                        key={search.name}
                        href={search.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-700 transition hover:bg-orange-100"
                      >
                        Search on {search.name}
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="mt-8 text-center">
          <Link
            href="/ats-report"
            className="font-semibold text-orange-600 hover:text-orange-700"
          >
            Back to ATS report
          </Link>
        </div>
      </div>
    </main>
  );
};

export default SuggestedJobsIndex;

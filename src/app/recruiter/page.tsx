import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StatCard } from "@/components/ui";
import styles from "@/components/admin/dashboard-card.module.css";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Recruiter overview",
  robots: { index: false, follow: false },
};

export default async function RecruiterIndexPage() {
  const user = await requireRole("RECRUITER", "ADMIN");
  if (user.role === "ADMIN") redirect("/admin");

  const vacancies = { createdById: user.id };
  const [vacancyCount, publishedCount, applicants, rejectedApplicants] =
    await Promise.all([
      prisma.job.count({ where: vacancies }),
      prisma.job.count({ where: { ...vacancies, status: "PUBLISHED" } }),
      prisma.application.groupBy({
        by: ["candidateId"],
        where: { job: vacancies },
      }),
      prisma.application.groupBy({
        by: ["candidateId"],
        where: { job: vacancies, status: "REJECTED" },
      }),
    ]);

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        Recruiter overview
      </h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
        Activity across the vacancies you created.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Vacancies created"
          value={vacancyCount}
          hint="Includes drafts and closed vacancies"
          className={styles.card}
        />
        <StatCard
          label="Published vacancies"
          value={publishedCount}
          className={`${styles.card} ${styles.published}`}
        />
        <StatCard
          label="Candidates who applied"
          value={applicants.length}
          hint="Each candidate is counted once"
          className={styles.card}
        />
        <StatCard
          label="Candidates with a rejection"
          value={rejectedApplicants.length}
          hint="At least one application currently marked rejected"
          className={`${styles.card} ${styles.closed}`}
        />
      </div>
    </section>
  );
}

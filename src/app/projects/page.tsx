import Link from 'next/link';
import dbConnect from '../lib/dbConnect';
import '../../../models/project';
import ProjectGroup from '../../../models/projectGroup';
import styles from '../proposed/proposed.module.css';
import TopBar from '../components/TopBar';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await dbConnect();

  const groups = await ProjectGroup.find({})
    .populate('projects')
    .sort({ createdAt: -1 })
    .lean();

  return (
    <>
    <TopBar />
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>Projects</p>
        <h1 className={styles.title}>Explore project collections</h1>
        <p className={styles.subtitle}>
          Each project brings together its route layers, stations, and rollout status in one focused map.
        </p>
      </section>

      <section className={styles.grid}>
        {groups.map((group: any) => {
          const projectCount = Array.isArray(group.projects) ? group.projects.length : 0;
          const slug = group.slug || group.name;
          const categorySummary = Array.from(new Set((group.projects || []).map((project: any) => project?.category).filter(Boolean))).join(' · ');
          const statusSummary = (group.projects || []).reduce((summary: Record<string, number>, project: any) => {
            const status = project?.status || 'other';
            summary[status] = (summary[status] || 0) + 1;
            return summary;
          }, {});

          return (
            <article key={group._id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>{group.name}</h2>
                  {group.description ? (
                    <p className={styles.description}>{group.description}</p>
                  ) : (
                    <p className={styles.descriptionMuted}>No description provided.</p>
                  )}
                </div>
                <span className={styles.count}>{projectCount} KML layers</span>
              </div>
              <div className={styles.summaryRow}>
                {categorySummary && <span className={styles.summaryChip}>{categorySummary}</span>}
                {Object.entries(statusSummary).map(([status, count]) => <span key={status} className={styles.summaryChip}>{count} {status}</span>)}
              </div>

              <div className={styles.actions}>
                <Link className={styles.button} href={`/projects/${slug}`}>
                  Open project
                </Link>
              </div>
            </article>
          );
        })}

        {!groups.length && (
          <div className={styles.emptyState}>No projects have been created yet.</div>
        )}
      </section>
    </main>
    </>
  );
}

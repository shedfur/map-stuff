import { isLocalDemo } from "../lib/dbConnect";
import Link from "next/link";
import styles from "./topbar.module.css";

import type { Category } from "../../types/atlas";
export default function TopBar({
  categories,
  active,
  snapshot,
}: {
  categories: Category[];
  active?: string;
  snapshot?: boolean;
}) {
  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.brand} aria-label="National Infra Atlas">
        <span className={styles.mark}>N</span>National Infra Atlas
      </Link>
      <nav className={styles.nav} aria-label="Primary navigation">
        {[
          { _id: "", name: "Overview", shortName: "" },
          ...categories,
          { _id: "projects", name: "Projects", shortName: "" },
        ].map((c) => (
          <Link
            key={c._id}
            className={
              styles.link + " " + (active === c._id ? styles.active : "")
            }
            href={"/" + c._id}
            prefetch={false}
          >
            {c.shortName || c.name}
          </Link>
        ))}
      </nav>
      {(snapshot || isLocalDemo) && (
        <small
          style={{ marginLeft: "auto", color: "#945007", fontWeight: 700 }}
        >
          {snapshot ? "Read-only snapshot" : "Local demo"}
        </small>
      )}
    </header>
  );
}

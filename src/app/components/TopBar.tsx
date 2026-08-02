"use client"

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import styles from './topbar.module.css'

const links = [
  { href: '/high-speed-rail/proposed', label: 'HSR', match: (path: string) => path.startsWith('/high-speed-rail') },
  { href: '/expressway/proposed', label: 'Expressways', match: (path: string) => path.startsWith('/expressway') },
  { href: '/metros/proposed', label: 'Metros', match: (path: string) => path.startsWith('/metros') },
  { href: '/projects', label: 'Projects', match: (path: string) => path.startsWith('/projects') },
]

export default function TopBar() {
  const pathname = usePathname() || ''

  return (
    <header className={styles.bar}>
      <Link href="/high-speed-rail/proposed" className={styles.brand}>
        <span className={styles.mark}>N</span>
        <span>National Infra Atlas</span>
      </Link>
      <nav className={styles.nav} aria-label="Primary navigation">
        {links.map((link) => (
          <Link
            key={link.label}
            href={link.href}
            className={`${styles.link} ${link.match(pathname) ? styles.active : ''}`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}

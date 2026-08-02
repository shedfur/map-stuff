"use client"

import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';
import { useState, useEffect, useMemo } from 'react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import styles from './mapcontainer.module.css';
import TopBar from './components/TopBar';

const LeafletMap = dynamic(() => import('./components/map/map'), {
  ssr: false
});

type CategoryKey = 'high speed rail' | 'expressway' | 'metros';

const CATEGORY_OPTIONS: { key: CategoryKey; label: string; href: string }[] = [
  { key: 'high speed rail', label: 'HSR', href: '/high-speed-rail/proposed' },
  { key: 'expressway', label: 'Expressways', href: '/expressway/proposed' },
  { key: 'metros', label: 'Metros', href: '/metros/proposed' },
];

const CATEGORY_CONTEXT: Record<CategoryKey, { title: string; description: string }> = {
  'high speed rail': {
    title: 'High-Speed Rail',
    description: 'Explore India’s high-speed rail corridors, stations, and delivery stages.',
  },
  expressway: {
    title: 'Expressways',
    description: 'Explore national expressway routes and their rollout progress.',
  },
  metros: {
    title: 'Metro Networks',
    description: 'Explore metro routes, station layers, and construction stages.',
  },
};

const normalizeProject = (project: any) => {
  return {
    ...project,
    category: project?.category ? String(project.category).toLowerCase().trim() : '',
    status: (() => {
      const raw = project?.status ? String(project.status).toLowerCase().trim() : '';
      if (!raw) return '';
      if (raw.includes('complete')) return 'completed';
      if (raw.includes('propos')) return 'proposed';
      if (raw === 'uc' || raw === 'u/c' || raw === 'u c' || raw.includes('under') || (raw.includes('u') && raw.includes('c'))) return 'u/c';
      return raw;
    })(),
  };
};

const projectDatasetCache = new Map<string, any[]>();

type MapContainerProps = {
  allowedProjectIds?: string[];
  routeBaseSlug?: string;
  projectContext?: { name: string; description?: string; slug: string };
};

export default function MapContainer({ allowedProjectIds, routeBaseSlug, projectContext }: MapContainerProps) {
  return <MapContainerShell allowedProjectIds={allowedProjectIds} routeBaseSlug={routeBaseSlug} projectContext={projectContext} />;
}

type MapContainerShellProps = {
  allowedProjectIds?: string[];
  routeBaseSlug?: string;
  projectContext?: { name: string; description?: string; slug: string };
};

function MapContainerShell({ allowedProjectIds, routeBaseSlug, projectContext }: MapContainerShellProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [fullProjects, setFullProjects] = useState<any[]>([]); // cached all statuses for current category
  const [visibleProjectIds, setVisibleProjectIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const categoryKeyToSlug = (k: CategoryKey | null) => {
    if (k === 'high speed rail') return 'high-speed-rail';
    return k;
  };

  const getRouteState = (): { category: CategoryKey | null; scope: 'current' | 'currentAndUc' | 'currentUcProposed' } => {
    let category: CategoryKey | null = 'high speed rail';
    let scope: 'current' | 'currentAndUc' | 'currentUcProposed' = 'currentUcProposed';

    if (pathname) {
      const parts = pathname.split('/').filter(Boolean);
      const [firstPart, secondPart, thirdPart] = parts;

      if (firstPart === 'projects' && secondPart) {
        category = null;
        scope = thirdPart ? statusSlugToScope(thirdPart) : 'currentUcProposed';
      } else {
        const categoryFromPath = firstPart ? slugToCategoryKey(firstPart) : null;
        if (categoryFromPath) category = categoryFromPath;
        if (secondPart) scope = statusSlugToScope(secondPart);
      }
    }

    if (searchParams) {
      const categoryFromQuery = searchParams.get('category');
      const statusFromQuery = searchParams.get('status') || searchParams.get('scope');

      if (categoryFromQuery === 'high speed rail') category = 'high speed rail';
      else if (categoryFromQuery === 'expressway') category = 'expressway';
      else if (categoryFromQuery === 'metros') category = 'metros';

      if (statusFromQuery) {
          scope = statusSlugToScope(statusFromQuery);
      }
    }

    return { category, scope };
  };

  const slugToCategoryKey = (s: string): CategoryKey | null => {
    if (s === 'high-speed-rail') return 'high speed rail';
    if (s === 'expressway') return 'expressway';
    if (s === 'metros') return 'metros';
    return null;
  };

  const statusSlugToScope = (s: string) => {
    if (s === 'uc') return 'currentAndUc';
    if (s === 'completed') return 'current';
    return 'currentUcProposed'; // proposed or unknown => show proposed (all)
  };

  const { category: selectedCategory, scope: statusScope } = useMemo(() => getRouteState(), [pathname, searchParams]);

  // Fetch the full project list for the selected category (once), then filter client-side for scope changes.
  useEffect(() => {
    const fetchData = async () => {
      const cacheKey = `${selectedCategory || 'all'}|${Array.isArray(allowedProjectIds) && allowedProjectIds.length ? allowedProjectIds.join(',') : 'all'}`;
      const cachedProjects = projectDatasetCache.get(cacheKey);

      if (cachedProjects) {
        setLoading(false);
        setFetchError(null);
        setFullProjects(cachedProjects);
        setVisibleProjectIds(cachedProjects.map((p: any) => p._id || p.id || p.name));
        return;
      }

      setLoading(true);
      setFetchError(null);
      try {
        const params = new URLSearchParams({ scope: 'all' });
        if (selectedCategory) {
          params.set('category', selectedCategory);
        }
        const res = await fetch(`/api/getallmapdata?${params.toString()}`);
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          console.error('[MapContainer] fetch non-ok', res.status, text);
          setFetchError(`status ${res.status}: ${text}`);
          setFullProjects([]);
          setVisibleProjectIds([]);
          return;
        }
        const jsonData = await res.json();
        const normalized = Array.isArray(jsonData) ? jsonData.map((p) => normalizeProject(p)) : [];
        const scoped = Array.isArray(allowedProjectIds) && allowedProjectIds.length
          ? normalized.filter((project) => allowedProjectIds.includes(project._id || project.id || project.name))
          : normalized;
        projectDatasetCache.set(cacheKey, scoped);
        setFullProjects(scoped);
        setVisibleProjectIds(scoped.map((p: any) => p._id || p.id || p.name));
      } catch (err) {
        console.error('Failed to load map data', err);
        setFetchError(String(err));
        setFullProjects([]);
        setVisibleProjectIds([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [selectedCategory, allowedProjectIds]);

  // When fullProjects or statusScope changes, compute the filtered projects shown.
  useEffect(() => {
    const applyScopeFilter = () => {
      if (!fullProjects || !fullProjects.length) {
        setProjects([]);
        setVisibleProjectIds([]);
        return;
      }

      // Filter taking into account missing/empty statuses.
      const filtered = fullProjects.filter((p) => {
        const s = p.status || '';
        if (statusScope === 'current') return s === 'completed';
        if (statusScope === 'currentAndUc') return s === 'completed' || s === 'u/c';
        // proposed (currentUcProposed) should include proposed, u/c, completed AND missing/empty statuses
        return s === 'completed' || s === 'u/c' || s === 'proposed' || s === '' || s == null;
      });
      setProjects(filtered);
      const ids = filtered.map((p: any) => p._id || p.id || p.name);
      setVisibleProjectIds(ids);
    };

    applyScopeFilter();
  }, [fullProjects, statusScope]);

  useEffect(() => {
    if (!pathname) return;
    const parts = pathname.split('/').filter(Boolean);
    const [firstPart, secondPart, thirdPart] = parts;
    let cat = firstPart ? slugToCategoryKey(firstPart) : null;
    let scope = thirdPart
      ? statusSlugToScope(thirdPart)
      : secondPart
      ? statusSlugToScope(secondPart)
      : 'currentUcProposed';

    // If rewrite routed to /projects?category=...&status=..., pathname may be /projects.
    // Fall back to searchParams when pathname doesn't include expected category/status.
    if (!cat) {
      const catFromQuery = searchParams?.get('category');
      const statusFromQuery = searchParams?.get('status') || searchParams?.get('scope');
      if (catFromQuery) {
        // catFromQuery might be 'high speed rail' etc.
        // Map from category string to key
        if (catFromQuery === 'high speed rail') cat = 'high speed rail';
        else if (catFromQuery === 'expressway') cat = 'expressway';
        else if (catFromQuery === 'metros') cat = 'metros';
      }
      if (statusFromQuery) {
        scope = statusSlugToScope(statusFromQuery);
      }
    }
    // if path is only category (no status), redirect to /category/proposed
    if (firstPart && !secondPart) {
      const target = `/${firstPart}/proposed`;
      if (pathname !== target) router.replace(target);
    }
  }, [pathname, searchParams, router]);

  const visibleProjects = useMemo(() => projects, [projects]);
  const displayedProjects = visibleProjects;

  const filteredMapData = useMemo(() => {
    if (!visibleProjectIds || !visibleProjectIds.length) return [];
    return visibleProjects.filter((p) => visibleProjectIds.includes(p._id || p.id || p.name));
  }, [visibleProjects, visibleProjectIds]);

  

  const scopeLabel = statusScope === 'current' ? 'Completed' : statusScope === 'currentAndUc' ? 'Completed + U/C' : 'All stages';
  const categoryContext = selectedCategory ? CATEGORY_CONTEXT[selectedCategory] : null;

  return (
    <>
    <TopBar />
    <div className={styles.shell}>
      <section className={styles.controlPanel}>
        <div className={styles.panelHeader}>
          {projectContext ? (
            <>
              <Link href="/projects" className={styles.breadcrumb}>Projects <span>/</span> Project map</Link>
              <p className={styles.kicker}>Open project</p>
              <h1 className={styles.title}>{projectContext.name}</h1>
              <p className={styles.subtitle}>{projectContext.description || 'A collection of mapped infrastructure layers.'}</p>
              <span className={styles.projectBadge}>Project open</span>
            </>
          ) : (
            <>
              <Link href="/high-speed-rail/proposed" className={styles.breadcrumb}>National map <span>/</span> Category view</Link>
              <p className={styles.kicker}>Infrastructure category</p>
              <h1 className={styles.title}>{categoryContext?.title || 'National Infra Atlas'}</h1>
              <p className={styles.subtitle}>{categoryContext?.description || 'Explore infrastructure routes, station layers, and rollout progress.'}</p>
              <span className={styles.projectBadge}>{categoryContext ? 'Category open' : 'National map'}</span>
            </>
          )}
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Rollout Scope</h2>
          <div className={styles.segmented}>
            {[
              { slug: 'completed', label: 'Completed', scope: 'current' },
              { slug: 'uc', label: 'Completed + U/C', scope: 'currentAndUc' },
              { slug: 'proposed', label: 'Completed + U/C + Proposed', scope: 'currentUcProposed' },
            ].map((opt) => {
              const href = selectedCategory
                ? `/${categoryKeyToSlug(selectedCategory)}/${opt.slug}`
                : routeBaseSlug
                ? `/projects/${routeBaseSlug}/${opt.slug}`
                : `/projects/${opt.slug}`;
              const active = statusScope === (opt.scope as any);
              return (
                <Link
                  key={opt.slug}
                  href={href}
                  scroll={false}
                  className={`${styles.segment} ${active ? styles.segmentActive : ''}`}
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className={styles.statsRow}>
          <span className={styles.statChip}>{projectContext ? `Visible layers: ${filteredMapData.length} / ${displayedProjects.length}` : `Visible projects: ${displayedProjects.length}`}</span>
          <span className={styles.statChip}>{projectContext ? `Scope: ${scopeLabel}` : `Selected type: ${selectedCategory ? CATEGORY_OPTIONS.find((x) => x.key === selectedCategory)?.label : 'All types'}`}</span>
        </div>

        <div className={styles.projectListPanel}>
          <h3 className={styles.projectListTitle}>{projectContext ? 'Project layers' : 'Projects'}</h3>
          {loading && <div className={styles.projectListNote}>Loading…</div>}
          {!loading && !displayedProjects.length && (
            <div className={styles.projectListNote}>No projects</div>
          )}
          <ul className={styles.projectList}>
            {displayedProjects.map((p) => {
              const id = p._id || p.id || p.name;
              const checked = visibleProjectIds.includes(id);
              return (
                <li key={id} className={styles.projectItem}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        aria-label={`Toggle visibility for ${p.name || 'untitled project'}`}
                        onChange={() => {
                          setVisibleProjectIds((prev) =>
                            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                          );
                        }}
                      />
                    </label>
                    {projectContext ? <span className={styles.projectLabel}>{p.name || 'Untitled layer'}</span> : <span className={styles.projectLabel}>{p.name || 'Untitled'}</span>}
                    <span className={styles.projectMeta}>{p.status || ''}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <div className={styles.mapWrap}>
        <LeafletMap mapdata={filteredMapData} />

        {!loading && !visibleProjects.length && (
          <div className={styles.emptyOverlay}>No projects match the selected filters.</div>
        )}

        {loading && (
          <div
            className={styles.loadingOverlay}
            style={{
              background: 'rgba(255,255,255,0.08)',
              backdropFilter: 'blur(1px)',
              WebkitBackdropFilter: 'blur(1px)',
              zIndex: 99999,
              pointerEvents: 'none',
            }}
          >
            <div className={styles.loadingCard}>Loading map data...</div>
          </div>
        )}
      </div>
    </div>
    </>
  );
}

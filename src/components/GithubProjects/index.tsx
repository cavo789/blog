/**
 * GithubProjects Component
 *
 * Displays a dynamic grid of GitHub repositories for a given user.
 * Repositories are fetched from the GitHub API and cached locally for performance.
 * Users can filter repositories by language, archived status, minimum star count,
 * and search by keyword (name or description).
 *
 * Features:
 * - Fetches all public repositories for a specified GitHub username
 * - Caches repository data in localStorage for 24 hours
 * - Separates active and archived repositories
 * - Sorts repositories by popularity (stars) or alphabetically
 * - Dynamically generates language filter options from fetched data
 * - Provides a search bar for keyword filtering
 * - Applies visual enhancements including fade-in animation and language-based styling
 *
 * Props:
 * @param {string} username - GitHub username to fetch repositories for (required)
 *
 * Example usage:
 * <GithubProjects username="cavo789" />
 */

import { useEffect, useState, useMemo, useCallback, type JSX } from "react";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import Card from "@site/src/components/Card";
import CardHeader from "@site/src/components/Card/CardHeader";
import CardFooter from "@site/src/components/Card/CardFooter";
import CardBody from "@site/src/components/Card/CardBody";
import Translate, { translate } from "@docusaurus/Translate";
import clsx from "clsx";
import styles from "./styles.module.css";
import { FaStar, FaCodeBranch } from "react-icons/fa";

interface Repo {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  archived: boolean;
  stargazers_count: number;
  forks_count: number;
}

interface Filters {
  language: string;
  archived: string;
}

interface Props {
  /** GitHub username to fetch repositories for (required) */
  username: string;
}

// GitHub language colors
const languageColors: Record<string, string> = {
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  TypeScript: "#2b7489",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Go: "#00ADD8",
  Rust: "#dea584",
  Java: "#b07219",
  C: "#555555",
  "C++": "#f34b7d",
  default: "#6a82fb",
};

// Sort repositories
const sortRepos = (repos: Repo[], isArchived: boolean): Repo[] => {
  if (isArchived) {
    return [...repos].sort((a, b) => a.name.localeCompare(b.name));
  }
  return [...repos].sort((a, b) => {
    if (a.stargazers_count !== b.stargazers_count) {
      return b.stargazers_count - a.stargazers_count;
    }
    return a.name.localeCompare(b.name);
  });
};

export default function GithubProjects({ username }: Props): JSX.Element {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [archivedRepos, setArchivedRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Filters>({
    language: "All",
    archived: "All",
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [gridRef] = useAutoAnimate({ duration: 200 });

  const cacheKey = `githubRepos_${username}`;

  const loadCachedRepos = useCallback((): Repo[] | null => {
    const cachedData = localStorage.getItem(cacheKey);
    const now = new Date().getTime();
    if (cachedData) {
      const { repos, expiration } = JSON.parse(cachedData);
      if (expiration > now) {
        return repos;
      }
    }
    return null;
  }, [cacheKey]);

  const fetchAllRepos = useCallback(async () => {
    const allRepos: Repo[] = [];
    let page = 1;
    const perPage = 100;

    try {
      let hasMoreRepos = true;
      while (hasMoreRepos) {
        const response = await fetch(
          `https://api.github.com/users/${username}/repos?per_page=${perPage}&page=${page}`,
        );
        // A refusal (403 once the anonymous quota is spent) also carries a JSON body: without this
        // check it reads as "no more repos" and an empty list is cached for 24 hours.
        if (!response.ok) {
          throw new Error(`GitHub API answered ${response.status}`);
        }
        const data = await response.json();
        if (data.length > 0) {
          allRepos.push(...data);
          page++;
        } else {
          hasMoreRepos = false;
        }
      }

      const archived = allRepos.filter((repo) => repo.archived);
      const nonArchived = allRepos.filter((repo) => !repo.archived);
      setRepos(sortRepos(nonArchived, false));
      setArchivedRepos(sortRepos(archived, true));

      const expirationTime = new Date().getTime() + 24 * 60 * 60 * 1000;
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ repos: allRepos, expiration: expirationTime }),
      );
    } catch (error) {
      console.error("Error fetching GitHub repositories:", error);
    } finally {
      setLoading(false);
    }
  }, [username, cacheKey]);

  useEffect(() => {
    const cached = loadCachedRepos();
    if (cached) {
      const archived = cached.filter((repo) => repo.archived);
      const nonArchived = cached.filter((repo) => !repo.archived);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage read (client-only) with an async-fetch fallback path, not derivable at render time
      setRepos(sortRepos(nonArchived, false));
      setArchivedRepos(sortRepos(archived, true));
      setLoading(false);
    } else {
      fetchAllRepos();
    }
  }, [loadCachedRepos, fetchAllRepos]);

  const allRepos = useMemo(() => [...repos, ...archivedRepos], [repos, archivedRepos]);

  const languageOptions = useMemo(() => {
    const langs = new Set<string>();
    allRepos.forEach((repo) => {
      if (repo.language) langs.add(repo.language);
    });
    return Array.from(langs).sort();
  }, [allRepos]);

  const filteredRepos = useMemo(() => {
    return allRepos.filter((repo) => {
      const matchesLanguage =
        filters.language === "All" || repo.language === filters.language;
      const matchesArchived =
        filters.archived === "All" || String(repo.archived) === filters.archived;
      const matchesSearch =
        searchTerm.trim() === "" ||
        repo.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (repo.description &&
          repo.description.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesLanguage && matchesArchived && matchesSearch;
    });
  }, [allRepos, filters, searchTerm]);

  const renderRepoCard = (repo: Repo, isArchived = false) => {
    const languageColor = languageColors[repo.language ?? ""] || languageColors.default;

    return (
      <div key={repo.id} className={clsx("col col--4 margin-bottom--lg", styles.fadeIn)}>
        <Card
          shadow="md"
          className={styles.github_projects_card}
          style={{
            borderTop: `5px solid ${languageColor}`,
            boxShadow: `0 -2px 10px ${languageColor}55`,
          }}
        >
          <CardHeader>
            <a
              href={repo.html_url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.repo_link}
            >
              {repo.name}
              {isArchived && (
                <span className={styles.archived_label}>
                  {" ("}
                  <Translate id="githubProjects.archived">Archived</Translate>
                  {")"}
                </span>
              )}
            </a>
          </CardHeader>

          <CardBody>
            <a
              href={repo.html_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: "none" }}
            >
              <p>
                {repo.description || (
                  <Translate id="githubProjects.noDescription">
                    No description available
                  </Translate>
                )}
              </p>
            </a>
          </CardBody>

          <CardFooter>
            <FaStar /> {repo.stargazers_count} <FaCodeBranch /> {repo.forks_count}{" "}
            <span
              className={styles.language_dot}
              style={{ backgroundColor: languageColor }}
            ></span>
            {repo.language || <Translate id="githubProjects.unknown">Unknown</Translate>}
          </CardFooter>
        </Card>
      </div>
    );
  };

  if (loading) {
    return (
      <p>
        <Translate id="githubProjects.loading">Loading repositories...</Translate>
      </p>
    );
  }

  return (
    <div className={clsx(styles.github_projects_container, "container")}>
      <div className={styles.filters_panel}>
        <label className={styles.filterLabel}>
          <Translate id="githubProjects.filters.search">Search:</Translate>
          <input
            type="text"
            placeholder={translate({
              id: "githubProjects.filters.searchPlaceholder",
              message: "Search by name or description",
            })}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </label>

        <div className={styles.filterLabel}>
          <Translate id="githubProjects.filters.language">Language:</Translate>
          <div
            className={styles.pillRow}
            role="group"
            aria-label={translate({
              id: "githubProjects.filters.language",
              message: "Language:",
            })}
          >
            <button
              type="button"
              className={clsx(
                styles.filterPill,
                filters.language === "All" && styles.filterPillActive,
              )}
              aria-pressed={filters.language === "All"}
              onClick={() => setFilters((prev) => ({ ...prev, language: "All" }))}
            >
              {translate({ id: "githubProjects.filters.all", message: "All" })}
            </button>
            {languageOptions.map((lang) => (
              <button
                key={lang}
                type="button"
                className={clsx(
                  styles.filterPill,
                  filters.language === lang && styles.filterPillActive,
                )}
                aria-pressed={filters.language === lang}
                onClick={() => setFilters((prev) => ({ ...prev, language: lang }))}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.filterLabel}>
          <Translate id="githubProjects.filters.status">Status:</Translate>
          <div
            className={styles.pillRow}
            role="group"
            aria-label={translate({
              id: "githubProjects.filters.status",
              message: "Status:",
            })}
          >
            <button
              type="button"
              className={clsx(
                styles.filterPill,
                filters.archived === "All" && styles.filterPillActive,
              )}
              aria-pressed={filters.archived === "All"}
              onClick={() => setFilters((prev) => ({ ...prev, archived: "All" }))}
            >
              {translate({ id: "githubProjects.filters.all", message: "All" })}
            </button>
            <button
              type="button"
              className={clsx(
                styles.filterPill,
                filters.archived === "false" && styles.filterPillActive,
              )}
              aria-pressed={filters.archived === "false"}
              onClick={() => setFilters((prev) => ({ ...prev, archived: "false" }))}
            >
              {translate({ id: "githubProjects.filters.active", message: "Active" })}
            </button>
            <button
              type="button"
              className={clsx(
                styles.filterPill,
                filters.archived === "true" && styles.filterPillActive,
              )}
              aria-pressed={filters.archived === "true"}
              onClick={() => setFilters((prev) => ({ ...prev, archived: "true" }))}
            >
              {translate({
                id: "githubProjects.filters.archived",
                message: "Archived",
              })}
            </button>
          </div>
        </div>
      </div>

      {filteredRepos.length > 0 ? (
        <div ref={gridRef} className="row">
          {filteredRepos.map((repo) => renderRepoCard(repo, repo.archived))}
        </div>
      ) : (
        <p>
          <Translate id="githubProjects.noMatches">
            No repositories match your filters.
          </Translate>
        </p>
      )}
    </div>
  );
}

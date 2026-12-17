import { Info, History } from "lucide-react";
import history from "@/lib/release-history.json";
const current = history.releases[0];
const groupOrder = [
  "Added",
  "Changed",
  "Fixed",
  "Removed",
  "Security",
  "Deprecated",
];
function releaseDate(date: string | null) {
  return date
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }).format(new Date(date + "T12:00:00Z"))
    : "Undated baseline";
}
export function AboutApp() {
  return (
    <section
      className="card settings-card about-app"
      aria-labelledby="about-app-heading"
    >
      <div className="card-heading">
        <div>
          <span className="modal-icon">
            <Info size={23} aria-hidden="true" />
          </span>
          <h2 id="about-app-heading">About raas paisa</h2>
          <p>App version and what’s changed.</p>
        </div>
        <span
          className="app-version"
          aria-label={`App version ${current.version}`}
        >
          v{current.version}
        </span>
      </div>
      <dl className="settings-list">
        <div>
          <dt>Version</dt>
          <dd>{current.version}</dd>
        </div>
        <div>
          <dt>Release date</dt>
          <dd>
            <time dateTime={current.date || undefined}>
              {releaseDate(current.date)}
            </time>
          </dd>
        </div>
      </dl>
      <p className="about-app-note">
        This is the version loaded on this device. Installing an available app
        update doesn’t clear your entries.
      </p>
      <details className="release-notes">
        <summary>
          <History size={17} aria-hidden="true" />
          Release notes<span>{history.releases.length} versions</span>
        </summary>
        <div className="release-list">
          {history.releases.map((release, index) => (
            <article
              key={release.version}
              aria-labelledby={`release-${release.version}`}
            >
              <div className="release-heading">
                <h3 id={`release-${release.version}`}>
                  v{release.version}
                  {index === 0 && <span>Current</span>}
                </h3>
                <time dateTime={release.date || undefined}>
                  {releaseDate(release.date)}
                </time>
              </div>
              {groupOrder.map((group) => {
                const notes = (
                  release.sections as Record<string, string[] | undefined>
                )[group];
                return notes?.length ? (
                  <div className="release-group" key={group}>
                    <h4>{group}</h4>
                    <ul>
                      {notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })}
            </article>
          ))}
        </div>
      </details>
      <p className="about-app-note">
        Release notes describe application changes, not deployment status. Demo
        data stays local; cloud accounts require a separately configured
        backend.
      </p>
    </section>
  );
}

/** Decorative placeholders are hidden from assistive technology; each state has one status label. */
export function ArticleListLoading() {
  return (
    <div className="loading-list" role="status" aria-label="Loading articles">
      <div aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <div className="loading-story" key={index}>
            <div className="loading-story-copy">
              <div className="loading-story-meta">
                <span className="loading-shape loading-source-icon" />
                <span className="loading-shape loading-source-name" />
                <span className="loading-shape loading-date" />
              </div>
              <span className="loading-shape loading-story-title" />
              <span className="loading-shape loading-story-excerpt" />
              <span className="loading-shape loading-story-excerpt short" />
            </div>
            <span className="loading-shape loading-thumbnail" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArticleBodyLoading() {
  return (
    <div className="loading-body" role="status" aria-label="Loading article">
      <div aria-hidden="true">
        <div className="loading-paragraph">
          <span className="loading-shape" />
          <span className="loading-shape" />
          <span className="loading-shape" />
          <span className="loading-shape short" />
        </div>
        <div className="loading-paragraph">
          <span className="loading-shape" />
          <span className="loading-shape" />
          <span className="loading-shape medium" />
        </div>
        <div className="loading-paragraph">
          <span className="loading-shape" />
          <span className="loading-shape" />
          <span className="loading-shape short" />
        </div>
      </div>
    </div>
  );
}

export function ReaderLoading() {
  return (
    <main className="loading-shell" role="status" aria-label="Loading your reading space">
      <div className="loading-shell-inner" aria-hidden="true">
        <aside className="loading-sidebar">
          <span className="loading-shape loading-brand" />
          <span className="loading-shape loading-side-button" />
          <span className="loading-shape loading-side-label" />
          <span className="loading-shape loading-side-item" />
          <span className="loading-shape loading-side-item short" />
          <span className="loading-shape loading-side-item" />
        </aside>
        <div className="loading-main">
          <div className="loading-topbar">
            <span className="loading-shape loading-source-name" />
          </div>
          <div className="loading-main-content">
            <span className="loading-shape loading-side-label" />
            <span className="loading-shape loading-page-title" />
            <span className="loading-shape loading-page-subtitle" />
            <span className="loading-shape loading-search" />
            <div className="loading-shell-stories">
              {[0, 1, 2].map((index) => (
                <div className="loading-story" key={index}>
                  <div className="loading-story-copy">
                    <span className="loading-shape loading-source-name" />
                    <span className="loading-shape loading-story-title" />
                    <span className="loading-shape loading-story-excerpt" />
                  </div>
                  <span className="loading-shape loading-thumbnail" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

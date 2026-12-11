export function FeatureStatus({ tone, children }) {
  return <span className="feature-status" data-tone={tone} role="status">{children}</span>
}

export default function FeatureIntro({ icon: Icon, label, title, accent, description, status, actions, children }) {
  return (
    <header className="feature-intro">
      <div className="feature-intro-row">
        <div className="feature-intro-heading">
          <div className="feature-intro-meta">
            <span className="feature-intro-pill"><Icon size={14} aria-hidden="true" /> {label}</span>
            {status}
          </div>
          <h1>{title} <span>{accent}</span></h1>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </div>
      {children && <div className="feature-intro-details">{children}</div>}
    </header>
  )
}

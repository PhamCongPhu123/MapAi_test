export function FeatureStatus({ icon: Icon, live = true, children }) {
  return (
    <span className="feature-status" role={live ? 'status' : undefined}>
      <Icon size={15} aria-hidden="true" /> {children}
    </span>
  )
}

export default function FeatureIntro({ icon: Icon, title, accent, description, actions, children }) {
  return (
    <header className="feature-intro">
      <div className="feature-intro-row">
        <div className="feature-intro-heading">
          <span className="feature-intro-icon"><Icon size={24} aria-hidden="true" /></span>
          <div>
            <h1>{title} <span>{accent}</span></h1>
            {description && <p>{description}</p>}
          </div>
        </div>
        <div className="feature-intro-actions">{actions}</div>
      </div>
      {children && <div className="feature-intro-details">{children}</div>}
    </header>
  )
}

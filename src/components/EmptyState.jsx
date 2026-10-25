export default function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={`surface flex flex-col items-center px-6 py-12 text-center ${className}`}>
      {Icon ? (
        <span className="mb-4 grid h-11 w-11 place-items-center rounded-2xl border border-border bg-secondary">
          <Icon className="h-5 w-5 text-muted-foreground" strokeWidth={1.9} />
        </span>
      ) : null}
      <p className="font-display text-base font-semibold tracking-tight">{title}</p>
      {description ? (
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
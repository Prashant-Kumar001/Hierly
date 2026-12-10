export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto max-w-md py-6">
      <div className="card p-7 shadow-pop">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <p className="mt-5 text-center text-sm text-muted">{footer}</p>}
    </div>
  );
}

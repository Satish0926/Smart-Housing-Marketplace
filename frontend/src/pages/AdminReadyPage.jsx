function AdminReadyPage() {
  return (
    <section className="space-y-6">
      <div className="panel p-6">
        <p className="text-xs uppercase tracking-[0.14em] text-textDim">Admin Workspace</p>
        <h1 className="hero-title mt-2 text-textMain">Console Is Role-Protected And Ready</h1>
        <p className="mt-2 text-sm text-textDim">
          This route is protected by role and prepared for audit, listing moderation, and compliance workflows.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="metric-card">
          <p className="text-sm text-textDim">Policy Layer</p>
          <p className="metric-value">RBAC</p>
          <p className="mt-1 text-xs text-textSoft">Backend role remains source of truth.</p>
        </div>
        <div className="metric-card">
          <p className="text-sm text-textDim">Moderation Queue</p>
          <p className="metric-value">Ready</p>
          <p className="mt-1 text-xs text-textSoft">UI shell prepared for approval workflows.</p>
        </div>
        <div className="metric-card">
          <p className="text-sm text-textDim">Compliance Trail</p>
          <p className="metric-value">Active</p>
          <p className="mt-1 text-xs text-textSoft">Foundation supports auditable actions.</p>
        </div>
      </div>
    </section>
  );
}

export default AdminReadyPage;

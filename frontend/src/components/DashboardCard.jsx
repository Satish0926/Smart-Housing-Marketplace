function DashboardCard({ title, value, subtitle }) {
  return (
    <div className="metric-card">
      <p className="text-sm text-textDim">{title}</p>
      <h3 className="metric-value">{value}</h3>
      <p className="mt-2 text-sm font-semibold text-accent">{subtitle}</p>
    </div>
  );
}

export default DashboardCard;

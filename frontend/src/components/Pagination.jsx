function Pagination({ page, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, start + 4);
  for (let value = start; value <= end; value += 1) {
    pages.push(value);
  }

  return (
    <nav className="panel-soft flex flex-wrap items-center justify-center gap-2 p-3">
      <button className="btn-secondary px-3 py-2" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        Prev
      </button>
      {pages.map((value) => (
        <button
          key={value}
          className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
            value === page
              ? "text-white shadow-soft"
              : "border border-slate-300 bg-white text-textMain hover:border-accent"
          }`}
          style={value === page ? { backgroundImage: "linear-gradient(135deg, #1769ff 0%, #13a3b3 100%)" } : undefined}
          onClick={() => onPageChange(value)}
        >
          {value}
        </button>
      ))}
      <button
        className="btn-secondary px-3 py-2"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

export default Pagination;

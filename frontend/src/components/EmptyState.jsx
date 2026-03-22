function EmptyState({ title, description }) {
  return (
    <section className="panel glass-highlight p-8 text-center">
      <div className="mx-auto w-fit rounded-full border border-slate-200 bg-white/90 px-4 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-textDim">
        Ready For Data
      </div>
      <h3 className="card-title mt-4">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-textDim">{description}</p>
    </section>
  );
}

export default EmptyState;

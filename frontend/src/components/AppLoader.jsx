import { brand } from "../utils/branding";

function AppLoader({ title = "Preparing your workspace", description = "Loading verified listings, account state, and dashboard data." }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="panel glass-highlight w-full max-w-lg p-8 text-center sm:p-10">
        <div className="mx-auto flex w-fit items-center gap-3 rounded-full border border-slate-200 bg-white/85 px-4 py-2 shadow-soft">
          <div className="grid h-11 w-11 place-items-center rounded-2xl text-sm font-bold text-white" style={{ backgroundImage: "linear-gradient(135deg, #1769ff 0%, #13a3b3 100%)" }}>
            {brand.initials}
          </div>
          <div className="text-left">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-textDim">{brand.name}</p>
            <p className="text-sm font-semibold text-textMain">Loading secure session</p>
          </div>
        </div>

        <h1 className="page-title mt-6">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-textDim">{description}</p>

        <div className="mt-8 flex justify-center gap-3">
          <span className="loader-orb" />
          <span className="loader-orb" style={{ animationDelay: "0.12s" }} />
          <span className="loader-orb" style={{ animationDelay: "0.24s" }} />
        </div>
      </div>
    </div>
  );
}

export default AppLoader;

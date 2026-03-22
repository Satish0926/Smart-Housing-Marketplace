const METHODS = [
  {
    value: "card",
    title: "Card",
    description: "Pay securely with your card and confirm instantly."
  },
  {
    value: "cash",
    title: "Cash",
    description: "Reserve with a visit slot and close offline."
  },
  {
    value: "emi",
    title: "EMI",
    description: "Pay in installments (Loan/EMI)."
  }
];

function EMISelector({ value, onChange }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {METHODS.map((method) => {
        const active = value === method.value;
        return (
          <button
            key={method.value}
            type="button"
            onClick={() => onChange(method.value)}
            className={`rounded-[22px] border p-4 text-left transition ${
              active
                ? "border-[#1d73f6] bg-[linear-gradient(135deg,rgba(23,105,255,0.10)_0%,rgba(19,163,179,0.14)_100%)] shadow-[0_14px_28px_rgba(23,105,255,0.10)]"
                : "border-[#dce8fb] bg-white hover:-translate-y-0.5 hover:border-[#94beff]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-textMain">{method.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-textDim">{method.description}</p>
              </div>
              <span
                className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold ${
                  active ? "border-[#1d73f6] bg-[#1d73f6] text-white" : "border-slate-300 text-transparent"
                }`}
              >
                *
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default EMISelector;

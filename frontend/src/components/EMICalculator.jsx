import { formatCurrency } from "../utils/formatters";

const INTEREST_OPTIONS = [8, 10];
const TENURE_OPTIONS = [6, 12, 24, 36];

function EMICalculator({
  propertyPrice,
  loanAmount,
  interestRate,
  tenure,
  summary,
  onLoanAmountChange,
  onInterestRateChange,
  onTenureChange
}) {
  const minLoan = Math.max(100000, Math.round(Number(propertyPrice || 0) * 0.4));
  const maxLoan = Math.max(minLoan, Number(propertyPrice || 0));

  return (
    <section className="rounded-[26px] border border-[#dce8fb] bg-gradient-to-br from-white via-[#f8fbff] to-[#eef6ff] p-4 shadow-[0_16px_34px_rgba(14,39,80,0.08)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow-text">EMI calculator</p>
          <h2 className="card-title mt-2">Plan the loan before you apply</h2>
          <p className="mt-2 text-sm leading-relaxed text-textDim">
            Tune the loan amount, interest rate, and tenure to see a realistic monthly EMI instantly.
          </p>
        </div>
        <div className="rounded-[22px] border border-[#dce8fb] bg-white/92 px-4 py-3 text-right shadow-[0_10px_24px_rgba(14,39,80,0.06)]">
          <p className="eyebrow-text">Monthly EMI</p>
          <p className="card-title mt-2">{formatCurrency(summary.monthlyEmi)}</p>
        </div>
      </div>

      <div className="mt-5 rounded-[20px] border border-[#d7e5fb] bg-white/85 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-textMain">Loan amount</span>
          <span className="font-semibold text-accent">{formatCurrency(loanAmount)}</span>
        </div>
        <input
          type="range"
          min={minLoan}
          max={maxLoan}
          step="50000"
          value={loanAmount}
          onChange={(event) => onLoanAmountChange(Number(event.target.value))}
          className="mt-4 w-full accent-accent"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-textDim">
          <span>{formatCurrency(minLoan)}</span>
          <span>{formatCurrency(maxLoan)}</span>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[0.92fr_1.08fr]">
        <div className="rounded-[20px] border border-[#d7e5fb] bg-white/85 p-4">
          <p className="text-sm font-semibold text-textMain">Interest rate</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {INTEREST_OPTIONS.map((option) => {
              const active = interestRate === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => onInterestRateChange(option)}
                  className={`rounded-[18px] border px-4 py-3 text-left transition ${
                    active
                      ? "border-[#1d73f6] bg-[#edf4ff] text-[#1d73f6]"
                      : "border-slate-200 bg-white text-textDim hover:border-[#94beff]"
                  }`}
                >
                  <p className="text-sm font-semibold">{option}% fixed</p>
                  <p className="mt-1 text-xs opacity-80">{option === 8 ? "Lower rate" : "Flexible mock rate"}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-[20px] border border-[#d7e5fb] bg-white/85 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-textMain">Tenure</p>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-textDim">Best balance: 24 months</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {TENURE_OPTIONS.map((option) => {
              const active = tenure === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => onTenureChange(option)}
                  className={`rounded-[18px] border px-4 py-3 text-left transition ${
                    active
                      ? "border-[#1d73f6] bg-[linear-gradient(135deg,rgba(23,105,255,0.10)_0%,rgba(19,163,179,0.12)_100%)] text-[#0f4ec9]"
                      : "border-slate-200 bg-white text-textDim hover:border-[#94beff]"
                  }`}
                >
                  <p className="text-sm font-semibold">{option} months</p>
                  <p className="mt-1 text-xs opacity-80">{option === 24 ? "Balanced plan" : "Installment option"}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[18px] border border-[#dce8fb] bg-white/88 px-4 py-4">
          <p className="eyebrow-text">Monthly EMI</p>
          <p className="mt-2 text-lg font-bold text-textMain">{formatCurrency(summary.monthlyEmi)}</p>
        </div>
        <div className="rounded-[18px] border border-[#dce8fb] bg-white/88 px-4 py-4">
          <p className="eyebrow-text">Total payable</p>
          <p className="mt-2 text-lg font-bold text-textMain">{formatCurrency(summary.totalPayment)}</p>
        </div>
        <div className="rounded-[18px] border border-[#dce8fb] bg-white/88 px-4 py-4">
          <p className="eyebrow-text">Interest amount</p>
          <p className="mt-2 text-lg font-bold text-textMain">{formatCurrency(summary.totalInterest)}</p>
        </div>
      </div>
    </section>
  );
}

export default EMICalculator;

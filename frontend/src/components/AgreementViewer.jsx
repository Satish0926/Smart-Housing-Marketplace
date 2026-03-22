import { useMemo } from "react";
import { ArrowUpRight, DocumentText, Download } from "./icons";
import { resolveAssetUrl } from "../utils/assetUrl";

function AgreementViewer({
  agreementUrl,
  title = "Property Agreement",
  description = "Review the signed agreement or download a local copy whenever you need it.",
  showPreview = true
}) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL || "";
  const resolvedAgreementUrl = useMemo(() => resolveAssetUrl(agreementUrl, publicBaseUrl), [agreementUrl, publicBaseUrl]);

  return (
    <section className="rounded-[28px] border border-[#dce8fb] bg-gradient-to-br from-white via-[#f8fbff] to-[#eef6ff] p-4 shadow-[0_16px_36px_rgba(14,39,80,0.08)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="eyebrow-text">Property Agreement</p>
          <h2 className="card-title mt-2">{title}</h2>
          <p className="body-copy mt-2">{description}</p>
        </div>
        <div className="grid h-12 w-12 place-items-center rounded-[18px] bg-[linear-gradient(135deg,rgba(23,105,255,0.12)_0%,rgba(19,163,179,0.18)_100%)] text-[#1453cf]">
          <DocumentText />
        </div>
      </div>

      {resolvedAgreementUrl ? (
        <>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href={resolvedAgreementUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary inline-flex px-4 py-2.5"
            >
              <span className="mr-2 inline-flex align-middle">
                <ArrowUpRight />
              </span>
              View Agreement
            </a>
            <a
              href={resolvedAgreementUrl}
              download
              className="btn-secondary inline-flex px-4 py-2.5"
            >
              <span className="mr-2 inline-flex align-middle">
                <Download />
              </span>
              Download Agreement
            </a>
          </div>

          {showPreview ? (
            <div className="mt-5 overflow-hidden rounded-[22px] border border-[#dce8fb] bg-white shadow-[0_14px_30px_rgba(14,39,80,0.08)]">
              <iframe title={title} src={resolvedAgreementUrl} className="h-[420px] w-full bg-white" />
            </div>
          ) : null}
        </>
      ) : (
        <div className="mt-5 rounded-[20px] border border-dashed border-[#bfd7ff] bg-white/88 px-4 py-4 text-sm text-textDim">
          The agreement PDF will appear here as soon as the ownership record is ready.
        </div>
      )}
    </section>
  );
}

export default AgreementViewer;

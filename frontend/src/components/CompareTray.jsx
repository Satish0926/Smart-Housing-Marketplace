import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowsRightLeft, Close, Trash } from "./icons";
import { clearComparedHomes, getComparedHomes, removeComparedHome, subscribeComparedHomes } from "../services/compareHomes";
import { useAuth } from "../context/AuthContext";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCurrency } from "../utils/formatters";
import { getPricePerSqft } from "../utils/propertyInsights";

function getPrimaryImage(property) {
  return property?.gallery_image_urls?.[0] || property?.image_url || "";
}

function CompareTray() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function syncItems() {
      setItems(getComparedHomes(user?.id));
    }

    syncItems();
    return subscribeComparedHomes(syncItems);
  }, [user?.id]);

  useEffect(() => {
    if (!items.length) {
      setOpen(false);
    }
  }, [items.length]);

  if (!items.length) {
    return null;
  }

  return (
    <>
      <div className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-[34rem] -translate-x-1/2 items-center justify-between gap-3 rounded-[22px] border border-[#cfe0ff] bg-white/95 px-4 py-3 shadow-[0_18px_36px_rgba(10,26,59,0.14)] backdrop-blur-xl">
        <div className="min-w-0">
          <p className="eyebrow-text">Compare tray</p>
          <p className="line-clamp-1 text-sm font-semibold text-textMain">
            {items.length} home{items.length > 1 ? "s" : ""} ready to compare
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" className="btn-secondary px-4 py-2" onClick={() => setOpen(true)}>
            <span className="mr-2 inline-flex align-middle"><ArrowsRightLeft /></span>
            Open
          </button>
          <button type="button" className="btn-ghost border border-slate-200 bg-white/88 px-3 py-2" onClick={() => clearComparedHomes(user?.id)}>
            Clear
          </button>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-[130] bg-[#071529]/70 p-4" onClick={() => setOpen(false)}>
          <div
            className="scroll-shell mx-auto mt-6 max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-[30px] border border-[#d6e4ff] bg-[linear-gradient(180deg,#ffffff_0%,#f7fbff_100%)] shadow-[0_34px_80px_rgba(8,27,58,0.34)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-[30px] border-b border-[#dce8fb] bg-white px-5 py-5 sm:px-6">
              <div>
                <p className="eyebrow-text">Live comparison</p>
                <h2 className="page-title mt-2">Compare homes side by side</h2>
                <p className="body-copy mt-2">Review pricing, size, attention, and layout before making the next move.</p>
              </div>
              <button type="button" className="grid h-10 w-10 place-items-center rounded-[16px] border border-slate-200 bg-white text-textMain" onClick={() => setOpen(false)}>
                <Close />
              </button>
            </div>

            <div className={`grid gap-4 p-5 sm:p-6 ${items.length === 1 ? "lg:grid-cols-1" : items.length === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3"}`}>
              {items.map((property) => {
                const image = getPrimaryImage(property);
                return (
                  <article key={property.id} className="overflow-hidden rounded-[24px] border border-[#dce8fb] bg-white shadow-[0_14px_32px_rgba(14,39,80,0.08)]">
                    <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]">
                      {image ? <img src={resolveAssetUrl(image, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover" /> : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#10294e]/70 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-3 rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-[#183a68]">
                        {formatCurrency(property.price)}
                      </div>
                    </div>

                    <div className="space-y-4 p-4">
                      <div>
                        <h3 className="line-clamp-2 card-title">{property.title}</h3>
                        <p className="body-copy mt-1">
                          {property.area_name}, {property.city}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="subtle-tile p-3">
                          <p className="eyebrow-text">Layout</p>
                          <p className="mt-2 text-base font-semibold text-textMain">{property.bhk} BHK</p>
                        </div>
                        <div className="subtle-tile p-3">
                          <p className="eyebrow-text">Bathrooms</p>
                          <p className="mt-2 text-base font-semibold text-textMain">{property.bathrooms}</p>
                        </div>
                        <div className="subtle-tile p-3">
                          <p className="eyebrow-text">Area</p>
                          <p className="mt-2 text-base font-semibold text-textMain">{property.square_feet} sqft</p>
                        </div>
                        <div className="subtle-tile p-3">
                          <p className="eyebrow-text">Price / sqft</p>
                          <p className="mt-2 text-base font-semibold text-textMain">{formatCurrency(getPricePerSqft(property) || 0)}</p>
                        </div>
                      </div>

                      <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-3 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="eyebrow-text">Buyer interest</span>
                          <span className="text-sm font-semibold text-textMain">{property.view_count || 0} views</span>
                        </div>
                      </div>

                      {property.lifestyle_tags?.length ? (
                        <div className="flex flex-wrap gap-2">
                          {property.lifestyle_tags.slice(0, 4).map((tag) => (
                            <span key={tag} className="rounded-full border border-[#c7dbff] bg-gradient-to-r from-[#f8fbff] to-[#edf5ff] px-2.5 py-1 text-xs font-semibold text-[#46608a]">
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="btn-secondary flex-1 px-4 py-2.5" onClick={() => navigate(`/app/property/${property.id}`)}>
                          Open details
                        </button>
                        <button type="button" className="btn-ghost border border-slate-200 bg-white px-3 py-2.5" onClick={() => removeComparedHome(property.id, user?.id)}>
                          <Trash />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default CompareTray;

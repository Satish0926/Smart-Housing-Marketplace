import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ErrorText from "../components/ErrorText";
import { createProperty } from "../services/propertyService";
import { COUNTRIES, getCities, getStates } from "../utils/locationData";
import {
  sanitizeMultilineInput,
  sanitizeNumericInput,
  sanitizeTextInput
} from "../utils/sanitizeInput";

const initialForm = {
  title: "",
  description: "",
  country: "India",
  state: "",
  city: "",
  area_name: "",
  bhk: 2,
  bathrooms: 2,
  square_feet: 1200,
  price: 5000000,
  lifestyle_tags: ""
};

function AddPropertyPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const states = getStates(form.country);
  const cities = getCities(form.country, form.state);
  const [images, setImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [createdPropertyId, setCreatedPropertyId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const previews = images.map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file)
    }));
    setImagePreviews(previews);

    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [images]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((prev) => {
      const next = {
        ...prev,
        [name]:
          name === "description"
            ? sanitizeMultilineInput(value, 1200)
            : ["bhk", "bathrooms", "square_feet", "price"].includes(name)
            ? sanitizeNumericInput(value, 10)
            : sanitizeTextInput(value, name === "lifestyle_tags" ? 160 : 120)
      };
      if (name === "country") { next.state = ""; next.city = ""; }
      if (name === "state") { next.city = ""; }
      return next;
    });
  }

  function onFileChange(event) {
    const selected = Array.from(event.target.files || []).slice(0, 8);
    setImages(selected);
    setCreatedPropertyId("");
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setCreatedPropertyId("");

    const requiredFields = [
      ["title", "Title"],
      ["description", "Description"],
      ["country", "Country"],
      ["state", "State"],
      ["city", "City"],
      ["area_name", "Area / Locality"]
    ].filter(([key]) => !String(form[key] || "").trim());

    if (requiredFields.length > 0) {
      setError(`Please fill: ${requiredFields.map(([, label]) => label).join(", ")}.`);
      return;
    }
    if (Number(form.bhk) < 1 || Number(form.bathrooms) < 1 || Number(form.square_feet) < 100 || Number(form.price) <= 0) {
      setError("Please enter valid property specs and price.");
      return;
    }
    if (images.length === 0) {
      setError("Please upload at least one property image.");
      return;
    }

    const tags = form.lifestyle_tags
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const formData = new FormData();
    formData.append("title", form.title);
    formData.append("description", form.description);
    formData.append("city", form.city);
    formData.append("area_name", form.area_name);
    formData.append("bhk", String(form.bhk));
    formData.append("bathrooms", String(form.bathrooms));
    formData.append("square_feet", String(form.square_feet));
    formData.append("price", String(form.price));
    formData.append("lifestyle_tags", JSON.stringify(tags));
    images.forEach((file) => formData.append("images", file));

    setSubmitting(true);
    try {
      const createdProperty = await createProperty(formData);
      setSuccess("Property created successfully.");
      setCreatedPropertyId(createdProperty?.id || "");
      setForm(initialForm);
      setImages([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "Failed to create property.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="hero-surface reveal-up p-4 text-white sm:p-5">
        <div className="relative z-10 grid gap-5 lg:grid-cols-[1.06fr_0.94fr] lg:items-end">
          <div>
            <p className="link-chip border-white/18 bg-white/10 text-white">Seller Workspace</p>
            <h1 className="hero-title mt-4 text-white">Create a listing that feels ready for serious buyers</h1>
            <p className="body-copy-light mt-3 max-w-xl">
              Publish strong visuals, structured specs, and clean area details so buyers can trust the listing immediately.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Photos</p>
              <p className="stat-value text-white">{images.length}/8</p>
              <p className="mt-1 text-sm text-blue-50/80">Uploaded media</p>
            </div>
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Configuration</p>
              <p className="stat-value text-white">{form.bhk || 0} BHK</p>
              <p className="mt-1 text-sm text-blue-50/80">{form.bathrooms || 0} bathrooms</p>
            </div>
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Listing price</p>
              <p className="stat-value text-white">INR</p>
              <p className="mt-1 truncate text-sm text-blue-50/80">{String(form.price || "").replace(/\B(?=(\d{3})+(?!\d))/g, ",") || "0"}</p>
            </div>
          </div>
        </div>
      </div>

      <section className="grid gap-4 xl:grid-cols-[1.08fr_0.92fr]">
        <div className="panel p-4 sm:p-5">
          <form className="grid grid-cols-1 gap-4 lg:grid-cols-2" onSubmit={onSubmit} noValidate>
          <div className="rounded-2xl border border-slate-200 bg-panelSoft p-4 lg:col-span-2">
            <p className="text-sm font-semibold text-textMain">Core Listing Details</p>
            <p className="mt-1 text-xs text-textDim">Title, description, city, and area information for your listing card.</p>
          </div>

          <div className="lg:col-span-2">
            <label className="label">Title *</label>
            <input className="input" name="title" placeholder="e.g., 3BHK Lake View Apartment" value={form.title} onChange={updateField} required />
          </div>
          <div className="lg:col-span-2">
            <label className="label">Description *</label>
            <textarea
              className="input min-h-[120px]"
              name="description"
              placeholder="Add highlights, amenities, and nearby landmarks"
              value={form.description}
              onChange={updateField}
              required
            />
          </div>
          <div>
            <label className="label">Country *</label>
            <select className="input" name="country" value={form.country} onChange={updateField} required>
              <option value="">Select country</option>
              {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">State *</label>
            <select className="input" name="state" value={form.state} onChange={updateField} required disabled={!form.country}>
              <option value="">Select state</option>
              {states.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="label">City *</label>
            <select className="input" name="city" value={form.city} onChange={updateField} required disabled={!form.state}>
              <option value="">Select city</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Area Name *</label>
            <input className="input" name="area_name" placeholder="e.g., Gachibowli" value={form.area_name} onChange={updateField} required />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-panelSoft p-4 lg:col-span-2">
            <p className="text-sm font-semibold text-textMain">Property Specs</p>
            <p className="mt-1 text-xs text-textDim">Configuration, size, and pricing inputs used in search and comparisons.</p>
          </div>

          <div>
            <label className="label">BHK *</label>
            <input className="input" name="bhk" type="number" value={form.bhk} onChange={updateField} min="1" required />
          </div>
          <div>
            <label className="label">Bathrooms *</label>
            <input
              className="input"
              name="bathrooms"
              type="number"
              value={form.bathrooms}
              onChange={updateField}
              min="1"
              required
            />
          </div>
          <div>
            <label className="label">Square Feet *</label>
            <input
              className="input"
              name="square_feet"
              type="number"
              value={form.square_feet}
              onChange={updateField}
              min="100"
              required
            />
          </div>
          <div>
            <label className="label">Price (INR) *</label>
            <input className="input" name="price" type="number" value={form.price} onChange={updateField} min="1" required />
          </div>
          <div className="lg:col-span-2">
            <label className="label">Lifestyle Tags (comma separated)</label>
            <input className="input" name="lifestyle_tags" placeholder="metro, family, gated" value={form.lifestyle_tags} onChange={updateField} />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-panelSoft p-4 lg:col-span-2">
            <p className="text-sm font-semibold text-textMain">Media</p>
            <p className="mt-1 text-xs text-textDim">Upload up to 8 images. The first image becomes the primary thumbnail.</p>
          </div>

          <div className="lg:col-span-2">
            <label className="label">Property Images * (first image becomes main)</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.svg"
              multiple
              required
              className="input file:mr-4 file:rounded-xl file:border-0 file:bg-accent file:px-3 file:py-2 file:text-white"
              onChange={onFileChange}
            />
            {images.length > 0 ? (
              <ul className="mt-3 rounded-2xl border border-slate-200 bg-panelSoft p-3 text-xs text-textDim">
                {images.map((file, idx) => (
                  <li key={`${file.name}-${idx}`} className="py-1">
                    {idx === 0 ? "Main: " : "Gallery: "}
                    {file.name}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="lg:col-span-2">
            {success ? <p className="status-note success">{success}</p> : null}
            <ErrorText message={error} />
          </div>
          <div className="lg:col-span-2 flex flex-wrap gap-3">
            <button className="btn-primary" type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Create Property"}
            </button>
            {createdPropertyId ? (
              <button type="button" className="btn-secondary" onClick={() => navigate(`/app/property/${createdPropertyId}`)}>
                Open Listing
              </button>
            ) : null}
          </div>
        </form>
        </div>

        <aside className="space-y-4">
          <div className="panel p-4 sm:p-5">
            <p className="eyebrow-text">Listing Preview</p>
            <h2 className="card-title mt-2">{form.title || "Your property headline will appear here"}</h2>
            <p className="mt-2 text-sm text-textDim">
              {form.area_name || "Area"}, {form.city || "City"}{form.state ? `, ${form.state}` : ""}
            </p>

            <div className="mt-5 overflow-hidden rounded-[24px] border border-slate-200 bg-[linear-gradient(135deg,#dce9ff_0%,#d5f4ff_48%,#def7ef_100%)]">
              {imagePreviews[0] ? (
                <img src={imagePreviews[0].url} alt={imagePreviews[0].name} className="h-56 w-full object-cover" />
              ) : (
                <div className="grid h-56 place-items-center px-6 text-center text-sm text-textDim">
                  Upload a lead image to make the listing more trustworthy at first glance.
                </div>
              )}
            </div>

            {imagePreviews.length > 1 ? (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {imagePreviews.slice(1, 5).map((preview) => (
                  <div key={preview.url} className="overflow-hidden rounded-[14px] border border-slate-200 bg-white">
                    <img src={preview.url} alt={preview.name} className="h-16 w-full object-cover" />
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="subtle-tile p-3">
                <p className="text-[11px] uppercase tracking-[0.14em] text-textDim">Beds</p>
                <p className="mt-2 text-lg font-semibold text-textMain">{form.bhk || 0}</p>
              </div>
              <div className="subtle-tile p-3">
                <p className="text-[11px] uppercase tracking-[0.14em] text-textDim">Baths</p>
                <p className="mt-2 text-lg font-semibold text-textMain">{form.bathrooms || 0}</p>
              </div>
              <div className="subtle-tile p-3">
                <p className="text-[11px] uppercase tracking-[0.14em] text-textDim">Sqft</p>
                <p className="mt-2 text-lg font-semibold text-textMain">{form.square_feet || 0}</p>
              </div>
            </div>
          </div>

          <div className="panel-soft p-4 sm:p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-textDim">Seller Tips</p>
            <div className="mt-4 space-y-3">
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">Lead with clarity</p>
                <p className="mt-1 text-sm text-textDim">Use a concise title and mention the strongest buyer signal first.</p>
              </div>
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">Add landmark context</p>
                <p className="mt-1 text-sm text-textDim">Descriptions that mention schools, metro access, or business hubs convert better.</p>
              </div>
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">Upload bright images</p>
                <p className="mt-1 text-sm text-textDim">The first photo becomes the thumbnail, so use the strongest exterior or living-space frame.</p>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </section>
  );
}

export default AddPropertyPage;

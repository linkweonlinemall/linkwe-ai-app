"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, PackageCheck, Save } from "lucide-react";

import { listGuidedProductDrafts, readGuidedProductDraft, saveGuidedProductDraft } from "@/app/actions/product";
import CompressedFileInput from "@/components/ui/CompressedFileInput";
import { PRODUCT_CATEGORIES } from "@/lib/categories";
import {
  EMPTY_GUIDED_PRODUCT, GUIDED_CONDITIONS, GUIDED_IMAGE_TYPES, GUIDED_MAX_IMAGES,
  GUIDED_PRODUCT_STEPS, guidedPhotoError, guidedProductFormData, guidedStepForErrors,
  validateGuidedProduct, type GuidedDraftSummary, type GuidedProductDraft,
  type GuidedProductErrors, type GuidedProductField, type GuidedProductValues,
} from "@/lib/vendor/guided-product-draft";
import s from "./guided-product-form.module.css";

type EditState = { dirty: boolean; busy: boolean };
type Screen = "edit" | "saved" | "drafts";
type State = { values: GuidedProductValues; photos: File[]; draft: GuidedProductDraft | null };
const cleanState = (): State => ({ values: { ...EMPTY_GUIDED_PRODUCT }, photos: [], draft: null });

function Field({ label, id, hint, error, children }: {
  label: string; id: string; hint?: string; error?: string; children: ReactNode;
}) {
  return <div className={s.field}>
    <label htmlFor={id}>{label}</label>
    {hint && <p className={s.hint} id={`${id}-hint`}>{hint}</p>}
    {children}
    {error && <p className={s.error} id={`${id}-error`}>{error}</p>}
  </div>;
}

const money = new Intl.NumberFormat("en-TT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function GuidedProductForm({ startAtDrafts, onStateChange }: {
  startAtDrafts: boolean; onStateChange: (edit: EditState) => void;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const firstField = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<Screen>(startAtDrafts ? "drafts" : "edit");
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<State>(cleanState);
  const [errors, setErrors] = useState<GuidedProductErrors>({});
  const [drafts, setDrafts] = useState<GuidedDraftSummary[] | null>(null);
  const [fetchError, setFetchError] = useState("");
  const [busy, setBusy] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [photoInputVersion, setPhotoInputVersion] = useState(0);
  const [focusError, setFocusError] = useState(false);
  const draftName = form.draft?.values.name;
  const data = form.values;
  const dirty = screen === "edit" && (form.photos.length > 0 ||
    JSON.stringify(data) !== JSON.stringify(form.draft?.values ?? EMPTY_GUIDED_PRODUCT));

  useEffect(() => { onStateChange({ dirty, busy: busy || compressing }); }, [dirty, busy, compressing, onStateChange]);
  useEffect(() => {
    const title = heading.current;
    title?.closest("dialog")?.scrollTo({ top: 0 });
    title?.focus({ preventScroll: true });
  }, [step, screen]);
  useEffect(() => {
    if (!focusError) return;
    firstField.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors, focusError, step]);
  useEffect(() => {
    if (screen !== "drafts" || drafts !== null) return;
    let active = true;
    void listGuidedProductDrafts()
      .then(result => {
        if (!active) return;
        if ("drafts" in result) setDrafts(result.drafts);
        else { setDrafts([]); setFetchError(result.error); }
      })
      .catch(() => { if (active) { setDrafts([]); setFetchError("Saved drafts could not load. Try again."); } });
    return () => { active = false; };
  }, [screen, drafts]);

  function fieldId(field: GuidedProductField) { return `${id}-${field}`; }
  function change<K extends keyof GuidedProductValues>(key: K, value: GuidedProductValues[K]) {
    setForm(current => ({ ...current, values: { ...current.values, [key]: value } }));
    setErrors(current => ({ ...current, [key]: undefined, _general: undefined }));
    setFocusError(false);
  }
  function inputProps(field: "name" | "description" | "category" | "condition" | "price" | "stock" | "weight" | "weightUnit" | "length" | "width" | "height" | "returnPolicy", hint = false) {
    const key = fieldId(field);
    return {
      id: key, name: field, value: data[field],
      "aria-invalid": Boolean(errors[field]),
      "aria-describedby": [hint ? `${key}-hint` : "", errors[field] ? `${key}-error` : ""].filter(Boolean).join(" ") || undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => change(field, event.target.value),
    };
  }

  function back() { setErrors({}); setFocusError(false); setStep(current => Math.max(0, current - 1)); }

  function next() {
    const failures = validateGuidedProduct(data, step);
    if (step === 1) {
      const photoError = guidedPhotoError(form.photos, form.draft?.images.length ?? 0);
      if (photoError) failures.images = photoError;
    }
    setErrors(failures);
    if (Object.values(failures).some(Boolean)) { setFocusError(true); return; }
    setFocusError(false);
    setStep(current => Math.min(GUIDED_PRODUCT_STEPS.length - 1, current + 1));
  }

  async function save() {
    if (busy || compressing) return;
    const failures = validateGuidedProduct(data);
    const photoError = guidedPhotoError(form.photos, form.draft?.images.length ?? 0);
    if (photoError) failures.images = photoError;
    if (Object.values(failures).some(Boolean)) {
      setErrors(failures); setStep(guidedStepForErrors(failures)); setFocusError(true); return;
    }
    setBusy(true);
    setErrors({});
    try {
      const result = await saveGuidedProductDraft(
        form.draft?.id ?? null, form.draft?.revision ?? null, guidedProductFormData(data, form.photos),
      );
      if (!result.ok) {
        setErrors(result.errors);
        setStep(guidedStepForErrors(result.errors));
        setFocusError(true);
        return;
      }
      setForm({ values: result.draft.values, draft: result.draft, photos: [] });
      setDrafts(null);
      setScreen("saved");
    } catch {
      setErrors({ _general: "Could not save the draft. Your entries are still here." });
    } finally { setBusy(false); }
  }

  async function loadDraft(draftId: string) {
    if (busy) return;
    setBusy(true);
    setFetchError("");
    try {
      const result = await readGuidedProductDraft(draftId);
      if (!result.ok) {
        setFetchError(result.errors._general ?? "Could not open this draft.");
        return;
      }
      setForm({ values: result.draft.values, draft: result.draft, photos: [] });
      setStep(0);
      setErrors({});
      setFocusError(false);
      setScreen("edit");
    } catch { setFetchError("This draft could not be opened. Try again."); }
    finally { setBusy(false); }
  }

  function startNew() {
    setForm(cleanState());
    setErrors({});
    setFocusError(false);
    setFetchError("");
    setStep(0);
    setScreen("edit");
  }

  if (screen === "drafts") return <section className={s.panel} aria-labelledby={`${id}-draft-list`}>
    <p className={s.kicker}>ADD A PRODUCT · YOUR WORK</p>
    <h3 className={s.headline} ref={heading} tabIndex={-1} id={`${id}-draft-list`}>Saved drafts</h3>
    <p className={s.intro}>Open an unpublished item from your store. Its saved details will be filled in.</p>
    {fetchError && <p className={s.errorBanner} role="alert">{fetchError}</p>}
    {drafts === null ? <p role="status">Loading drafts…</p> :
      drafts.length ? <ul className={s.drafts}>
        {drafts.map(draft => <li key={draft.id}>
          <button type="button" className={s.draftRow} disabled={busy} onClick={() => void loadDraft(draft.id)}>
            <span>{draft.name}</span><span>Open draft <ArrowRight size={16} aria-hidden="true"/></span>
          </button>
        </li>)}
      </ul> : !fetchError && <p>No simple product drafts yet.</p>}
    <div className={s.actions}>
      {fetchError && <button type="button" className={s.secondary} disabled={busy} onClick={() => { setFetchError(""); setDrafts(null); }}>Check again</button>}
      <button type="button" className={s.primary} disabled={busy} onClick={startNew}>Start a new draft <ArrowRight size={17} aria-hidden="true"/></button>
    </div>
  </section>;

  if (screen === "saved") return <section className={s.panel} aria-labelledby={`${id}-saved`}>
    <div className={s.savedIcon}><PackageCheck size={32} aria-hidden="true" /></div>
    <p className={s.kicker}>ADD A PRODUCT · DRAFT ONLY</p>
    <h3 className={s.headline} ref={heading} tabIndex={-1} id={`${id}-saved`}>Draft saved</h3>
    <p className={s.intro}><strong>{draftName}</strong> is saved in your store. Customers can’t see it yet.</p>
    <p className={s.note}>When you’re ready to publish, open this listing in Creation Zone. Check the public listing separately after publishing.</p>
    {fetchError && <p className={s.errorBanner} role="alert">{fetchError}</p>}
    <div className={s.actions}>
      <button type="button" className={s.secondary} disabled={busy} onClick={() => { setFetchError(""); setScreen("drafts"); }}>
        View saved drafts
      </button>
      <button type="button" className={s.primary} disabled={busy || !form.draft}
        onClick={() => form.draft && void loadDraft(form.draft.id)}>
        {busy ? "Opening draft…" : "Reopen this draft"} <ArrowRight size={17} aria-hidden="true"/>
      </button>
    </div>
  </section>;

  const current = GUIDED_PRODUCT_STEPS[step];
  const savedPhotos = form.draft?.images.length ?? 0;
  const colorCondition = data.condition === "NEW" ? "New" : data.condition === "USED" ? "Used" : "Refurbished";
  const category = PRODUCT_CATEGORIES.find(item => item.value === data.category);
  const numberFields = [["weight", "Packed weight"], ["length", "Length (cm)"], ["width", "Width (cm)"], ["height", "Height (cm)"]] as const;

  return <section className={s.panel} aria-labelledby={`${id}-heading`}>
    <div className={s.top}>
      <div>
        <p className={s.kicker}>ADD A PRODUCT · STEP {step + 1} OF {GUIDED_PRODUCT_STEPS.length}</p>
        <h3 className={s.headline} id={`${id}-heading`} ref={heading} tabIndex={-1}>{current.title}</h3>
      </div>
      <span className={s.draftTag}>{draftName ? "Editing a draft" : "New draft"}</span>
    </div>
    <p className={s.intro}>{current.help}</p>
    <ol className={s.stepper} aria-label="Steps in Add a product">
      {GUIDED_PRODUCT_STEPS.map((entry, index) => <li key={entry.title} aria-current={index === step ? "step" : undefined} data-reviewed={index < step}>
        <span className={s.stepIcon}>{index < step ? <Check size={15} aria-label="Reviewed"/> : String(index + 1)}</span>
        <span>{entry.title}</span>
      </li>)}
    </ol>
    {errors._general && <p className={s.errorBanner} role="alert">{errors._general}</p>}
    {focusError && !errors._general && Object.values(errors).some(Boolean) && (
      <p className={s.errorBanner} role="alert">Check the highlighted fields before continuing.</p>
    )}
    <form className={s.form} noValidate onSubmit={event => {
      event.preventDefault();
      if (busy || compressing) return;
      if (step === GUIDED_PRODUCT_STEPS.length - 1) void save();
      else next();
    }}>
      <div className={s.fields} ref={firstField} key={step}>
        {step === 0 && <>
          <Field label="Product name" id={fieldId("name")} hint="Use the name customers know, not your internal code." error={errors.name}>
            <input {...inputProps("name", true)} placeholder="e.g. Hand-poured coconut candle" maxLength={160} required/>
          </Field>
          <Field label="Description (optional)" id={fieldId("description")} error={errors.description}>
            <textarea {...inputProps("description")} placeholder="What is it made of? What does the customer receive?" rows={4} maxLength={2_000}/>
          </Field>
          <div className={s.pair}>
            <Field label="Category (optional)" id={fieldId("category")} error={errors.category}>
              <select {...inputProps("category")}>
                <option value="">Choose a category</option>
                {data.category && !category && <option value={data.category}>{data.category}</option>}
                {PRODUCT_CATEGORIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Condition" id={fieldId("condition")} error={errors.condition}>
              <select {...inputProps("condition")} required>
                <option value="">Choose the condition</option>
                {GUIDED_CONDITIONS.map(item => <option key={item} value={item}>{item === "NEW" ? "New" : item === "USED" ? "Used" : "Refurbished"}</option>)}
              </select>
            </Field>
          </div>
        </>}
        {step === 1 && <>
          <div className={s.photo}>
            <ImagePlus size={23} aria-hidden="true"/>
            <div>
              {form.photos.length > 0 ? <div>
                <strong>Ready to upload</strong>
                <ul className={s.selectedPhotos}>{form.photos.map((photo, index) => (
                  <li key={`${photo.name}-${index}`}>{photo.name}</li>
                ))}</ul>
                {errors.images && <p className={s.error} role="alert">{errors.images}</p>}
              </div> : <CompressedFileInput key={photoInputVersion} name="images" label="Product photos (optional for a draft)"
                accept={GUIDED_IMAGE_TYPES.join(",")} multiple
                maxFiles={Math.max(1, GUIDED_MAX_IMAGES - savedPhotos)} disabled={busy || savedPhotos >= GUIDED_MAX_IMAGES}
                error={errors.images}
                helperText="Use a clear photo of the actual item. The first is the listing’s main photo."
                onUploadingChange={setCompressing}
                onChange={event => {
                  const files = Array.from(event.target.files ?? []);
                  setForm(previous => ({ ...previous, photos: files }));
                  setErrors(previous => ({ ...previous, images: undefined }));
                }}
              />}
              {(savedPhotos > 0 || form.photos.length > 0) && <p className={s.hint}>{savedPhotos} saved · {form.photos.length} selected to upload</p>}
              {form.photos.length > 0 && <button className={s.subtle} type="button" disabled={compressing}
                onClick={() => { setForm(previous => ({ ...previous, photos: [] })); setPhotoInputVersion(version => version + 1); }}>Remove selected photos</button>}
            </div>
          </div>
          <div className={s.pair}>
            <Field label="Price (TTD)" id={fieldId("price")} hint="Enter dollars and cents, for example 125.00." error={errors.price}>
              <input {...inputProps("price", true)} inputMode="decimal" placeholder="0.00" required/>
            </Field>
            <Field label="Stock quantity (optional)" id={fieldId("stock")} hint="Leave blank only if stock is unlimited." error={errors.stock}>
              <input {...inputProps("stock", true)} inputMode="numeric" placeholder="e.g. 5"/>
            </Field>
          </div>
        </>}
        {step === 2 && <>
          <fieldset className={s.fulfilment}>
            <legend>How can customers get it?</legend>
            <label><input type="checkbox" name="allowDelivery" checked={data.allowDelivery} onChange={event => change("allowDelivery", event.target.checked)}/> Offer delivery</label>
            <label><input type="checkbox" name="allowPickup" checked={data.allowPickup} onChange={event => change("allowPickup", event.target.checked)}/> Offer local pickup</label>
          </fieldset>
          {data.allowDelivery && <div className={s.pair}>
            {numberFields.map(([field, label]) => <Field key={field} label={`${label} (optional for a draft)`} id={fieldId(field)} error={errors[field]}>
              <input {...inputProps(field)} inputMode="decimal"/>
            </Field>)}
            <Field label="Weight unit" id={fieldId("weightUnit")} error={errors.weightUnit}>
              <select {...inputProps("weightUnit")}><option value="">Select unit</option><option value="KG">Kilograms (kg)</option><option value="LB">Pounds (lb)</option></select>
            </Field>
          </div>}
          <Field label="Return policy (optional)" id={fieldId("returnPolicy")} error={errors.returnPolicy}>
            <textarea {...inputProps("returnPolicy")} placeholder="e.g. Unused items may be returned within 7 days." rows={3} maxLength={1_000}/>
          </Field>
          <p className={s.note}>You can save before working out delivery or pickup. Make sure your fulfilment and location details are complete before publishing.</p>
        </>}
        {step === 3 && <>
          <dl className={s.review}>
            <div><dt>Product</dt><dd>{data.name}</dd></div>
            <div><dt>Condition</dt><dd>{colorCondition}</dd></div>
            <div><dt>Price</dt><dd>TT$ {money.format(Number(data.price))}</dd></div>
            <div><dt>Stock</dt><dd>{data.stock.trim() || "Unlimited"}</dd></div>
            <div><dt>Photos</dt><dd>{savedPhotos + form.photos.length}</dd></div>
            <div><dt>Fulfilment</dt><dd>{[data.allowDelivery && "Delivery", data.allowPickup && "Local pickup"].filter(Boolean).join(" and ") || "Not set"}</dd></div>
          </dl>
          <p className={s.note}>Draft only. Nothing goes live when you press Save as draft.</p>
        </>}
      </div>
      <div className={s.actions}>
        {step > 0 && <button type="button" className={s.secondary} onClick={back} disabled={busy || compressing}><ArrowLeft size={17} aria-hidden="true"/> Back</button>}
        <button type="submit" className={s.primary} disabled={busy || compressing}>
          {busy ? "Saving draft…" : compressing ? "Preparing photos…" :
            step === GUIDED_PRODUCT_STEPS.length - 1 ? "Save as draft" : "Continue"}
          {step === GUIDED_PRODUCT_STEPS.length - 1 ? <Save size={17} aria-hidden="true"/> : <ArrowRight size={17} aria-hidden="true"/>}
        </button>
      </div>
    </form>
  </section>;
}

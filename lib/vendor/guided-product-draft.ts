export const GUIDED_PRODUCT_STEPS = [
  { title: "Product details", help: "Start with one product. Use a name your customers will recognise and describe what they get." },
  { title: "Photos, price & stock", help: "Show the actual item in good light. Enter the price in Trinidad and Tobago dollars and how many you can sell." },
  { title: "Delivery & pickup", help: "Choose how customers will get the item. If you offer delivery, use the size and weight of the packed parcel." },
  { title: "Review & save", help: "Check your details, then save your product as a draft. Saving here does not make it public." },
] as const;

export const GUIDED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const GUIDED_MAX_IMAGES = 10;
export const GUIDED_MAX_IMAGE_BYTES = 7 * 1024 * 1024;
export const GUIDED_CONDITIONS = ["NEW", "USED", "REFURBISHED"] as const;
export const GUIDED_WEIGHT_UNITS = ["", "KG", "LB"] as const;

export const EMPTY_GUIDED_PRODUCT = {
  name: "",
  description: "",
  category: "",
  condition: "",
  price: "",
  stock: "",
  allowDelivery: false,
  allowPickup: false,
  weight: "",
  weightUnit: "",
  length: "",
  width: "",
  height: "",
  returnPolicy: "",
};

export type GuidedProductValues = typeof EMPTY_GUIDED_PRODUCT;

export type GuidedProductDraft = {
  id: string;
  revision: string;
  values: GuidedProductValues;
  images: string[];
};
export type GuidedDraftSummary = { id: string; name: string; revision: string };
export type GuidedProductField = keyof GuidedProductValues | "images" | "_general";
export type GuidedProductErrors = Partial<Record<GuidedProductField, string>>;

export type GuidedDraftResult =
  | { ok: true; draft: GuidedProductDraft }
  | { ok: false; errors: GuidedProductErrors };

const LIMITS = {
  name: 160,
  description: 2_000,
  category: 120,
  condition: 30,
  price: 25,
  stock: 12,
  weight: 25,
  weightUnit: 5,
  length: 25,
  width: 25,
  height: 25,
  returnPolicy: 1_000,
} as const;

function isPrice(value: string) {
  return /^\d+(\.\d{1,2})?$/.test(value) && Number(value) <= 10_000_000;
}
function isStock(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 2_147_483_647;
}
function isMeasurement(value: string) {
  return /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 1_000_000;
}

export function guidedValuesFromForm(form: FormData): GuidedProductValues {
  const read = (field: keyof typeof LIMITS) => {
    const value = form.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: read("name"), description: read("description"), category: read("category"),
    condition: read("condition"), price: read("price"), stock: read("stock"),
    allowDelivery: form.get("allowDelivery") === "true",
    allowPickup: form.get("allowPickup") === "true",
    weight: read("weight"), weightUnit: read("weightUnit"), length: read("length"),
    width: read("width"), height: read("height"), returnPolicy: read("returnPolicy"),
  };
}

export function validateGuidedProduct(values: GuidedProductValues, step?: number): GuidedProductErrors {
  const errors: GuidedProductErrors = {};
  if (step === undefined || step === 0) {
    for (const field of ["name", "description", "category", "condition"] as const) {
      if (values[field].length > LIMITS[field]) errors[field] = `Use no more than ${LIMITS[field]} characters.`;
    }
    if (!values.name.trim()) errors.name = "Enter a product name.";
    if (!GUIDED_CONDITIONS.some(condition => condition === values.condition)) {
      errors.condition = "Choose the condition of your product.";
    }
  }
  if (step === undefined || step === 1) {
    if (!isPrice(values.price.trim())) errors.price = "Enter a valid price in TTD with up to two decimal places.";
    if (values.stock.trim() && !isStock(values.stock.trim())) errors.stock = "Enter a whole number for stock.";
  }
  if (step === undefined || step === 2) {
    if (values.returnPolicy.length > LIMITS.returnPolicy) errors.returnPolicy = "Use no more than 1,000 characters.";
    if (values.allowDelivery) {
      for (const field of ["weight", "length", "width", "height"] as const) {
        if (values[field].trim() && !isMeasurement(values[field].trim())) {
          errors[field] = "Enter a positive number with up to two decimal places.";
        }
      }
      if (!GUIDED_WEIGHT_UNITS.some(unit => unit === values.weightUnit) ||
          (values.weight.trim() && !values.weightUnit)) errors.weightUnit = "Choose kilograms or pounds.";
    }
  }
  return errors;
}

export function guidedProductFormData(values: GuidedProductValues, photos: File[]) {
  const form = new FormData();
  for (const key of Object.keys(EMPTY_GUIDED_PRODUCT) as (keyof GuidedProductValues)[]) {
    form.set(key, String(values[key]));
  }
  for (const photo of photos) form.append("images", photo);
  return form;
}

export function guidedPhotoError(photos: File[], existingCount: number) {
  if (photos.length + existingCount > GUIDED_MAX_IMAGES) return "Use no more than 10 photos.";
  if (photos.some(photo => !GUIDED_IMAGE_TYPES.some(type => photo.type === type))) {
    return "Choose JPG, PNG or WebP photos.";
  }
  if (photos.reduce((total, photo) => total + photo.size, 0) > GUIDED_MAX_IMAGE_BYTES) {
    return "Choose smaller photos so this upload stays under 7 MB.";
  }
}

export function guidedStepForErrors(errors: GuidedProductErrors): number {
  if (errors.name || errors.condition || errors.category || errors.description) return 0;
  if (errors.price || errors.stock || errors.images) return 1;
  if (errors.weight || errors.weightUnit || errors.length || errors.width || errors.height || errors.returnPolicy) return 2;
  return 3;
}

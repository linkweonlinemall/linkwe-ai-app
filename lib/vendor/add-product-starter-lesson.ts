const VENDOR_HOME = "/dashboard/vendor";
const PRODUCT_FORM = `${VENDOR_HOME}/creation/new`;

export const ADD_PRODUCT_HREF = `${PRODUCT_FORM}?type=product`;
export const ADD_PRODUCT_DRAFTS_HREF = `${VENDOR_HOME}/creation?type=product`;
export const ADD_PRODUCT_AUDIO_SRC = "/tutorials/rex-add-product.mp3";
export const ADD_PRODUCT_NARRATION =
  "Hey, I’m Rex. Let’s add your first product. Start with one item you sell. Give it a name customers will recognize, add a clear photo, and put in your price and how many you have in stock. Not ready to go live? Save it as a draft. You can come back and publish the same listing when you’re ready. Tap ‘Add a product’ and let’s get started.";

export function addProductLaunchMode(
  pathname: string,
  type: string | null,
): "resume-here" | "open" | "confirm" {
  if (pathname.replace(/\/$/, "") === PRODUCT_FORM && type === "product") {
    return "resume-here";
  }
  return pathname.replace(/\/$/, "") === VENDOR_HOME ? "open" : "confirm";
}

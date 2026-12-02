import { describe, expect, it } from "vitest";
import { findImageModel } from "@shared/models";
import { IMAGE_ABOUT_MODELS } from "@/components/content/ImageAbout";
import { imagePriceRange, imagePrices } from "../image-prices";

describe("image prices", () => {
  it("names only curated image models in the /image About section", () => {
    for (const id of Object.values(IMAGE_ABOUT_MODELS)) expect(findImageModel(id), id).toBeDefined();
  });

  it("prices the models the section quotes, on more than one provider", () => {
    for (const [id, size] of [[IMAGE_ABOUT_MODELS.nanoBananaPro, "1K"], [IMAGE_ABOUT_MODELS.nanoBanana2, "1K"], [IMAGE_ABOUT_MODELS.seedream, "2K"]] as const) {
      const r = imagePriceRange(id, size);
      expect(r, `${id} ${size}`).toBeDefined();
      expect(r!.min).toBeLessThan(r!.max);
    }
    expect(imagePrices(IMAGE_ABOUT_MODELS.schnell, "1K").length).toBeGreaterThan(0);
  });

  it("throws on an unknown model", () => {
    expect(() => imagePrices("nope/nope", "1K")).toThrow();
  });
});

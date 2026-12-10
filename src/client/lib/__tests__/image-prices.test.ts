import { describe, expect, it } from "vitest";
import { findImageModel } from "@shared/models";
import { IMAGE_ABOUT_MODELS } from "@/components/content/ImageAbout";
import { imagePriceRange, imagePrices, imageUnpriced } from "../image-prices";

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

  it("splits each provider that runs a model into priced and unpriced, with none in both", () => {
    for (const size of ["1K", "2K", "4K"] as const) {
      const priced = imagePrices(IMAGE_ABOUT_MODELS.nanoBanana3, size).map((p) => p.provider);
      const unpriced = imageUnpriced(IMAGE_ABOUT_MODELS.nanoBanana3, size);
      expect(priced.length, size).toBeGreaterThan(1);
      expect(priced.filter((p) => unpriced.includes(p)), size).toEqual([]);
    }
  });

  it("throws on an unknown model", () => {
    expect(() => imagePrices("nope/nope", "1K")).toThrow();
  });
});

/** Example prompts for the empty feeds. Clicking one fills the composer; the thumbnail is a still generated from that exact prompt. */
import type { ExamplePrompt } from "@/components/EmptyFeed";

export const IMAGE_EXAMPLES: ExamplePrompt[] = [
  {
    prompt: "Matte ceramic espresso cup on wet slate, rim light, steam caught mid-curl",
    image: "/examples/img-espresso.webp",
  },
  {
    prompt: "Editorial still life: brutalist concrete vases with wild poppies, hard noon shadows",
    image: "/examples/img-vases.webp",
  },
  {
    prompt: "Hands kneading dough on floured marble, window light, muted palette, close crop",
    image: "/examples/img-dough.webp",
  },
];

export const VIDEO_EXAMPLES: ExamplePrompt[] = [
  {
    prompt: "Slow aerial dolly over fog-covered pine forest at dawn, volumetric light through the canopy",
    image: "/examples/vid-forest.webp",
  },
  {
    prompt: "Steadicam walk through an empty greenhouse, dust in shafts of light, slow reveal",
    image: "/examples/vid-greenhouse.webp",
  },
  {
    prompt: "Locked-off shot of a diner at 3am, one customer, rain outside, sign flickering",
    image: "/examples/vid-diner.webp",
  },
];

import type { Verdict } from "@/lib/schemas";

// White text on these fields has at least 4.5:1 contrast in both themes.
export const VERDICT_COLOR: Record<Verdict, string> = {
  "Ready for Engineering Handoff": "bg-[#14694a]",
  "Needs Product Refinement": "bg-[#8a4b08]",
  "Major Gaps / Re-scope Required": "bg-[#9c1427]",
};

/** For a partial report, which has no verdict. */
export const NO_VERDICT_COLOR = "bg-[#3d4760]";

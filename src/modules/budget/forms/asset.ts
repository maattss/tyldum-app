import { type AssetInput, assetInput } from "@/modules/budget/contract";
import type { AssetType } from "@/modules/budget/domain/asset-type";
import { WHOLE_SHARE_BP } from "@/modules/budget/domain/portfolio";
import type { Result } from "./month";

/** `share` is the percentage as typed ("55", "33,3"); blank means the whole asset. */
export type AssetDraft = { name: string; type: AssetType | ""; share?: string };

export type AssetErrors = Partial<Record<keyof AssetDraft, string>>;

/** What was typed as a percentage, in basis points; NaN when it is not a number. */
function shareFrom(typed: string | undefined): number {
  const trimmed = typed?.trim() ?? "";

  return trimmed === ""
    ? WHOLE_SHARE_BP
    : Math.round(Number(trimmed.replace(/\s*%$/, "").replace(",", ".")) * 100);
}

/**
 * Check an asset's name, type and share with the API's own zod schema, so the browser and
 * the server cannot disagree about what is valid.
 */
export function readAsset(draft: AssetDraft): Result<AssetInput, AssetErrors> {
  const parsed = assetInput.safeParse({
    name: draft.name,
    type: draft.type,
    ownershipShareBp: shareFrom(draft.share),
  });

  if (parsed.success) {
    return { ok: true, input: parsed.data };
  }

  const errors: AssetErrors = {};

  for (const issue of parsed.error.issues) {
    const path = issue.path[0];
    const field = path === "ownershipShareBp" ? "share" : path;

    if (
      (field === "name" || field === "type" || field === "share") &&
      errors[field] === undefined
    ) {
      errors[field] = issue.message;
    }
  }

  return { ok: false, errors };
}

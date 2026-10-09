import { type AssetInput, assetInput } from "@/modules/budget/contract";
import type { AssetType } from "@/modules/budget/domain/asset-type";
import type { Result } from "./month";

export type AssetDraft = { name: string; type: AssetType | "" };

export type AssetErrors = Partial<Record<keyof AssetDraft, string>>;

/**
 * Check an asset's name and type with the API's own zod schema, so the browser and the
 * server cannot disagree about what is valid.
 */
export function readAsset(draft: AssetDraft): Result<AssetInput, AssetErrors> {
  const parsed = assetInput.safeParse(draft);

  if (parsed.success) {
    return { ok: true, input: parsed.data };
  }

  const errors: AssetErrors = {};

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];

    if ((field === "name" || field === "type") && errors[field] === undefined) {
      errors[field] = issue.message;
    }
  }

  return { ok: false, errors };
}

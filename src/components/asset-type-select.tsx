import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type AssetType, assetType, OWED_TYPES, OWNED_TYPES } from "@/lib/domain/asset-type";

type AssetTypeSelectProps = {
  id?: string;
  value: AssetType | "";
  onValueChange: (type: AssetType) => void;
  invalid?: boolean;
};

/** The nine asset types, grouped into what you own and what you owe. */
export function AssetTypeSelect({ id, value, onValueChange, invalid }: AssetTypeSelectProps) {
  return (
    <Select value={value} onValueChange={(next) => onValueChange(next as AssetType)}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
        <SelectValue placeholder="Choose a type" />
      </SelectTrigger>
      <SelectContent>
        {[
          { label: "Assets", types: OWNED_TYPES },
          { label: "Liabilities", types: OWED_TYPES },
        ].map((group) => (
          <SelectGroup key={group.label}>
            <SelectLabel>{group.label}</SelectLabel>
            {group.types.map((type) => (
              <SelectItem key={type} value={type}>
                {assetType(type).label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

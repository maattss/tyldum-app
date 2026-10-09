import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type AssetType,
  assetType,
  OWED_TYPES,
  OWNED_TYPES,
} from "@/modules/budget/domain/asset-type";
import { budgetMessages } from "@/modules/budget/messages";
import { useLocale, useMessages } from "@/lib/i18n/context";

const en = { placeholder: "Choose a type" };
const no: typeof en = { placeholder: "Velg en type" };

type AssetTypeSelectProps = {
  id?: string;
  value: AssetType | "";
  onValueChange: (type: AssetType) => void;
  invalid?: boolean;
};

/** The nine asset types, grouped into what you own and what you owe. */
export function AssetTypeSelect({ id, value, onValueChange, invalid }: AssetTypeSelectProps) {
  const { locale } = useLocale();
  const t = useMessages({ en, no });
  const common = useMessages(budgetMessages);

  return (
    <Select value={value} onValueChange={(next) => onValueChange(next as AssetType)}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
        <SelectValue placeholder={t.placeholder} />
      </SelectTrigger>
      <SelectContent>
        {[
          { label: common.assets, types: OWNED_TYPES },
          { label: common.liabilities, types: OWED_TYPES },
        ].map((group) => (
          <SelectGroup key={group.label}>
            <SelectLabel>{group.label}</SelectLabel>
            {group.types.map((type) => (
              <SelectItem key={type} value={type}>
                {assetType(type).label[locale]}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

import { Pencil, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { AssetIcon } from "@/components/asset-icon";
import { AssetTypeSelect } from "@/components/asset-type-select";
import { PageHeader } from "@/components/page-header";
import { Sparkline } from "@/components/sparkline";
import { StatTile } from "@/components/stat-tile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssets, useCreateAsset, useDeleteAsset, useUpdateAsset } from "@/lib/api/queries";
import { assetType } from "@/lib/domain/asset-type";
import { recordedSince } from "@/lib/domain/history";
import { formatKr } from "@/lib/domain/money";
import type { Portfolio, PortfolioAsset } from "@/lib/domain/portfolio";
import { addMonths, currentYearMonth } from "@/lib/domain/year-month";
import { type AssetDraft, type AssetErrors, readAsset } from "@/lib/forms/asset";

/** How many months of recorded values each row's sparkline covers. */
const SPARKLINE_MONTHS = 12;

export function AssetsPage() {
  const assets = useAssets();

  return (
    <div className="max-w-4xl">
      <PageHeader title="Assets & liabilities" />
      <p className="text-muted-foreground -mt-4 mb-6 text-sm">
        What you own and what you owe. Values are entered per month.
      </p>

      {assets.isPending ? (
        <Skeleton className="h-64" />
      ) : assets.isError ? (
        <p className="text-destructive text-sm">Could not load your assets. Try reloading.</p>
      ) : (
        <AssetsOverview portfolio={assets.data.portfolio} />
      )}
    </div>
  );
}

function AssetsOverview({ portfolio }: { portfolio: Portfolio }) {
  const now = currentYearMonth();
  const caption = (group: PortfolioAsset[]) =>
    portfolio.includesEstimates(group, now)
      ? "latest recorded value, some estimated"
      : "latest recorded value";
  const sparklineFrom = addMonths(now, -(SPARKLINE_MONTHS - 1));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {/* Current values carry the last recorded one forward, so an asset valued months
            ago still counts. Reading only this month once understated net worth. */}
        <StatTile
          label="Assets"
          ore={portfolio.ownedTotal(now)}
          caption={caption(portfolio.owned())}
        />
        <StatTile
          label="Liabilities"
          ore={portfolio.owedTotal(now)}
          caption={caption(portfolio.owed())}
        />
        <StatTile
          label="Net worth"
          ore={portfolio.netWorth(now)}
          caption="assets minus liabilities"
        />
      </div>

      <AddAssetForm />

      <div className="mt-8 space-y-8">
        {[
          { heading: "Assets", group: portfolio.owned(), empty: "Nothing owned recorded yet." },
          { heading: "Liabilities", group: portfolio.owed(), empty: "Nothing owed recorded yet." },
        ].map(({ heading, group, empty }) => (
          <section key={heading}>
            <h2 className="mb-3 font-medium">{heading}</h2>
            {group.length === 0 ? (
              <p className="text-muted-foreground text-sm">{empty}</p>
            ) : (
              <div className="bg-card divide-y overflow-hidden rounded-xl border">
                {group.map((asset) => (
                  <div key={asset.id} className="group flex items-center gap-4 p-4">
                    <AssetIcon type={asset.type} />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/assets/${asset.id}`}
                        className="block truncate font-medium hover:underline"
                      >
                        {asset.name}
                      </Link>
                      <div className="text-muted-foreground text-sm">
                        {assetType(asset.type).label}
                      </div>
                      {/* The estimate settings live on the asset's page; point the way there. */}
                      {(asset.type === "car" || asset.type === "property") && !asset.estimator && (
                        <Link
                          to={`/assets/${asset.id}#estimate`}
                          className="text-primary text-sm underline-offset-4 hover:underline"
                        >
                          Set up automatic estimate →
                        </Link>
                      )}
                    </div>
                    <div className="hidden sm:block">
                      <Sparkline
                        values={recordedSince(asset.values, sparklineFrom).map(
                          (value) => value.ore,
                        )}
                        color={`var(--viz-${assetType(asset.type).seriesSlot})`}
                      />
                    </div>
                    {/* shrink-0, or the amount is squeezed and spills over the name instead
                        of the name truncating. */}
                    <div className="shrink-0 text-right">
                      <div className="font-medium tabular-nums">
                        {formatKr(portfolio.valuationOf(asset, now).ore)}
                      </div>
                      <div className="text-muted-foreground text-sm">
                        {asset.values.length === 0
                          ? "no values"
                          : `${asset.values.length} ${asset.values.length === 1 ? "month" : "months"}`}
                        {portfolio.valuationOf(asset, now).source === "estimated" && " · estimated"}
                      </div>
                    </div>
                    <div className="flex opacity-40 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <EditAssetDialog asset={asset} />
                      <DeleteAssetButton asset={asset} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

function AssetFields({
  draft,
  onChange,
  errors,
  idPrefix,
}: {
  draft: AssetDraft;
  onChange: (draft: AssetDraft) => void;
  errors: AssetErrors;
  idPrefix: string;
}) {
  return (
    <>
      <div className="min-w-48 flex-1 space-y-2">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          aria-invalid={errors.name !== undefined}
          autoComplete="off"
        />
        {errors.name && <p className="text-destructive text-sm">{errors.name}</p>}
      </div>
      <div className="w-full space-y-2 sm:w-56">
        <Label htmlFor={`${idPrefix}-type`}>Type</Label>
        <AssetTypeSelect
          id={`${idPrefix}-type`}
          value={draft.type}
          onValueChange={(type) => onChange({ ...draft, type })}
          invalid={errors.type !== undefined}
        />
        {errors.type && <p className="text-destructive text-sm">{errors.type}</p>}
      </div>
    </>
  );
}

function AddAssetForm() {
  const empty: AssetDraft = { name: "", type: "" };
  const [draft, setDraft] = useState<AssetDraft>(empty);
  const [errors, setErrors] = useState<AssetErrors>({});
  const create = useCreateAsset();

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readAsset(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    create.mutate(result.input, {
      onSuccess: () => {
        toast.success(`Added ${result.input.name}`);
        setDraft(empty);
      },
      onError: () => toast.error("Could not add it. Try again."),
    });
  }

  return (
    <form onSubmit={submit} noValidate className="bg-card mt-8 rounded-xl border p-5">
      <h2 className="mb-3 font-medium">Add something</h2>
      <div className="flex flex-wrap items-start gap-3">
        <AssetFields draft={draft} onChange={setDraft} errors={errors} idPrefix="new-asset" />
        <Button type="submit" className="mt-[1.375rem]" disabled={create.isPending}>
          Add
        </Button>
      </div>
    </form>
  );
}

function EditAssetDialog({ asset }: { asset: PortfolioAsset }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AssetDraft>({ name: asset.name, type: asset.type });
  const [errors, setErrors] = useState<AssetErrors>({});
  const update = useUpdateAsset();

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = readAsset(draft);

    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    update.mutate(
      { id: asset.id, input: result.input },
      {
        onSuccess: () => {
          toast.success("Saved");
          setOpen(false);
        },
        onError: () => toast.error("Could not save. Try again."),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Start from the current values each time, not from an abandoned edit.
        if (next) {
          setDraft({ name: asset.name, type: asset.type });
          setErrors({});
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Edit ${asset.name}`}>
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-6">
          <DialogHeader>
            <DialogTitle>Edit</DialogTitle>
            <DialogDescription>
              Renaming or re-typing keeps every value already recorded against it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <AssetFields
              draft={draft}
              onChange={setDraft}
              errors={errors}
              idPrefix={`edit-${asset.id}`}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={update.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteAssetButton({ asset }: { asset: PortfolioAsset }) {
  const remove = useDeleteAsset();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Delete ${asset.name}`}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {asset.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This also deletes all {asset.values.length} recorded{" "}
            {asset.values.length === 1 ? "value" : "values"}. It cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() =>
              remove.mutate(asset.id, {
                onSuccess: () => toast.success(`Deleted ${asset.name}`),
                onError: () => toast.error("Could not delete it. Try again."),
              })
            }
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

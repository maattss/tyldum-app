import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssets, useFinances } from "@/lib/api/queries";

/**
 * Placeholder until phase 6. It already reads from the API, which proves the whole chain:
 * Clerk session → Bearer token → Vercel Function → Neon.
 */
export function DashboardPage() {
  const assets = useAssets();
  const finances = useFinances();

  return (
    <>
      <PageHeader title="Dashboard" />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Coming in phase 6</CardTitle>
          <CardDescription>Net worth, cash flow and allocation charts.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">
          {assets.isPending || finances.isPending ? (
            <Skeleton className="h-5 w-48" />
          ) : assets.isError || finances.isError ? (
            <p className="text-destructive">Could not reach the API.</p>
          ) : (
            <p>
              {assets.data.length} assets · {finances.data.length} months of cash flow recorded
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}

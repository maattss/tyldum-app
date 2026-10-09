import { getDatabase } from "../server/db/client.js";
import { fetchHousePriceIndex } from "../server/modules/budget/integrations/ssb.js";
import { saveHousePriceIndex } from "../server/modules/budget/repositories/estimators.js";

/**
 * Load SSB's house price index now, rather than waiting for the daily cron:
 *
 *   npm run index:refresh
 */
const rows = await fetchHousePriceIndex();
await saveHousePriceIndex(getDatabase(), rows);

console.log(`Stored ${rows.length} quarters of SSB's house price index.`);
process.exit(0);

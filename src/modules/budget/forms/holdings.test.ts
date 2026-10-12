import { describe, expect, test } from "vite-plus/test";
import { NBSP } from "../domain/money";
import { draftOf, emptyHolding, readHoldings, UNITS_MESSAGE } from "./holdings";

const row = (name: string, units: string, cost: string, value: string) => ({
  name,
  units,
  cost,
  value,
});

describe("readHoldings", () => {
  test("reads units and amounts as typed, with blank units for a fund", () => {
    expect(
      readHoldings({
        valuedOn: "2026-10-09",
        rows: [
          row(" Sparebanken Norge ", "1 681", "131 152", "331 795"),
          row("DNB Global Index A", "", "21 696", "23 469,50"),
          emptyHolding(),
        ],
      }),
    ).toEqual({
      ok: true,
      input: {
        valuedOn: "2026-10-09",
        holdings: [
          {
            name: "Sparebanken Norge",
            units: 1681,
            costBasisOre: 13_115_200,
            valueOre: 33_179_500,
          },
          { name: "DNB Global Index A", units: null, costBasisOre: 2_169_600, valueOre: 2_346_950 },
        ],
      },
    });
  });

  test("an empty list clears the account", () => {
    expect(readHoldings({ valuedOn: "2026-10-09", rows: [emptyHolding()] })).toEqual({
      ok: true,
      input: { valuedOn: "2026-10-09", holdings: [] },
    });
  });

  test("names what is wrong on each line", () => {
    expect(readHoldings({ valuedOn: "", rows: [row("", "fem", "", "-3")] })).toEqual({
      ok: false,
      errors: {
        valuedOn: "Enter a date.",
        rows: [
          {
            name: "Give it a name.",
            units: UNITS_MESSAGE,
            cost: "Enter an amount.",
            value: "An amount cannot be negative.",
          },
        ],
      },
    });
  });
});

describe("draftOf", () => {
  test("shows saved holdings as they would be typed", () => {
    expect(
      draftOf(
        [
          {
            name: "Tesla",
            units: 5,
            costBasisOre: 1_486_800,
            valueOre: 1_829_950,
            valuedOn: "2026-10-09",
          },
        ],
        "2026-10-12",
      ),
    ).toEqual({
      valuedOn: "2026-10-09",
      rows: [{ name: "Tesla", units: "5", cost: `14${NBSP}868`, value: `18${NBSP}299,50` }],
    });
  });

  test("starts a new list today with one empty line", () => {
    expect(draftOf([], "2026-10-12")).toEqual({ valuedOn: "2026-10-12", rows: [emptyHolding()] });
  });
});

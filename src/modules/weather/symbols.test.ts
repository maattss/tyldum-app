import { describe, expect, test } from "vite-plus/test";
import { describeSymbol } from "./symbols";

describe("MET's symbols", () => {
  test("read as words", () => {
    expect(describeSymbol("lightrain").label.no).toBe("Lett regn");
    expect(describeSymbol("heavyrainshowersandthunder_day").label.no).toBe("Torden");
    expect(describeSymbol("lightrainshowers_night").label.no).toBe("Regnbyger");
    expect(describeSymbol("clearsky_polartwilight").label.en).toBe("Clear");
    expect(describeSymbol("heavysleet").label.no).toBe("Sludd");
    expect(describeSymbol("something_new").label.en).toBe("Cloudy");
  });
});

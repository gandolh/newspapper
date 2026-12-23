import { describe, expect, it } from "vitest";
import { foldText } from "./fold.js";

describe("foldText", () => {
  it("takes the marks off Romanian letters, with a comma or a cedilla, in both cases", () => {
    expect(foldText("șȘşŞ țȚţŢ ăĂâÂîÎ é")).toBe("ssss tttt aaaaii e");
    expect(foldText("Știri din Țara Bârsei")).toBe("stiri din tara barsei");
  });

  it("takes the marks off text that is already taken apart", () => {
    expect(foldText("S\u0326tiri fat\u0326a\u0306")).toBe("stiri fata");
  });

  it("leaves letters that have no mark to take off", () => {
    expect(foldText("Łódź đ ß")).toBe("łodz đ ß");
  });
});

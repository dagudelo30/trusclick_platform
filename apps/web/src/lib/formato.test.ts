import { describe, expect, it } from "vitest";
import { cop, dec, dec1, num, pct } from "./formato";

describe("formato de cifras", () => {
  it("pesos sin decimales, con punto de miles", () => {
    expect(cop(27400)).toBe("$ 27.400");
    expect(cop(22377.5)).toBe("$ 22.378");
  });

  it("una pérdida lleva el signo delante del símbolo", () => {
    expect(cop(-10390)).toBe("−$ 10.390");
    expect(cop(-0.2)).toBe("$ 0");
  });

  it("decimales con coma y porcentajes con espacio", () => {
    expect(num(1234567)).toBe("1.234.567");
    expect(dec(4.017)).toBe("4,02");
    expect(dec1(1.12)).toBe("1,1");
    expect(pct(0.75)).toBe("75 %");
  });
});

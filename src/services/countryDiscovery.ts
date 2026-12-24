export const COUNTRY_DENSITY = [
  { min: 0, label: "0", color: "#dedfd5" },
  { min: 1, label: "1–10", color: "#c8cebd" },
  { min: 11, label: "11–50", color: "#9da88d" },
  { min: 51, label: "51–200", color: "#74836e" },
  { min: 201, label: "201+", color: "#495b4b" },
] as const;

export function getCountryFill(count: number): string {
  for (let index = COUNTRY_DENSITY.length - 1; index >= 0; index--) {
    if (count >= COUNTRY_DENSITY[index].min) {
      return COUNTRY_DENSITY[index].color;
    }
  }

  return COUNTRY_DENSITY[0].color;
}

export function getCountryCode(
  properties?: Record<string, unknown> | null,
): string | null {
  for (const value of [properties?.ISO_A2_EH, properties?.ISO_A2]) {
    if (typeof value === "string" && /^[A-Z]{2}$/.test(value)) {
      return value;
    }
  }

  return null;
}

const countryNames = new Intl.DisplayNames(["en"], {
  type: "region",
});

export function getCountryName(code: string): string {
  return countryNames.of(code) ?? code;
}

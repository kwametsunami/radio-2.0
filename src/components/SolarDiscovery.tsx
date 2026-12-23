import type { SolarMode } from "../services/solarDiscovery";

const modes: {
  value: SolarMode;
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "sunrise", label: "Sunrise" },
  { value: "daylight", label: "Daylight" },
  { value: "sunset", label: "Sunset" },
  { value: "night", label: "Night" },
];

type SolarDiscoveryProps = {
  mode: SolarMode;
  searchedAt: string;
  onChange: (mode: SolarMode) => void;
};

export default function SolarDiscovery({
  mode,
  searchedAt,
  onChange,
}: SolarDiscoveryProps) {
  return (
    <div className="tr1fm-solar-discovery">
      <div
        className="tr1fm-solar-modes"
        role="group"
        aria-label="Solar discovery mode"
      >
        {modes.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => onChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode !== "all" && (
        <div className="tr1fm-solar-time">
          <span>Results at {searchedAt.slice(11, 16)} UTC</span>

          <button type="button" onClick={() => onChange(mode)}>
            Refresh
          </button>
        </div>
      )}
    </div>
  );
}

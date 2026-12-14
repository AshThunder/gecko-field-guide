/**
 * Archival numeric, currency, date, and catalog formatting helpers.
 * Strictly zero em-dashes or en-dashes across all formatted strings.
 */

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "N/A";
  }

  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (abs === 0) return "$0.00";
  if (abs >= 1_000_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
  }
  if (abs >= 1) {
    return `${sign}$${abs.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (abs >= 0.01) {
    return `${sign}$${abs.toFixed(4)}`;
  }
  if (abs >= 0.0001) {
    return `${sign}$${abs.toFixed(6)}`;
  }
  if (abs >= 0.000001) {
    return `${sign}$${abs.toFixed(8)}`;
  }
  return `${sign}$${abs.toExponential(2)}`;
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "N/A";
  }

  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (abs === 0) return "$0";
  if (abs >= 1_000_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 1 : 2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  }
  if (abs >= 100) {
    return `${sign}$${Math.round(abs)}`;
  }
  if (abs >= 1) {
    return `${sign}$${abs.toFixed(2)}`;
  }
  return formatUsd(value);
}

export interface FormatPctOptions {
  signed?: boolean;
  decimals?: number;
}

export function formatPct(
  value: number | null | undefined,
  options?: FormatPctOptions | boolean
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "N/A";
  }

  const signed =
    typeof options === "boolean" ? options : (options?.signed ?? false);
  const decimals =
    typeof options === "object" && options?.decimals !== undefined
      ? options.decimals
      : Math.abs(value) >= 100
        ? 1
        : 2;

  const abs = Math.abs(value);
  if (abs > 0 && abs < 0.01 && decimals <= 2) {
    const prefix = value < 0 ? "-" : signed ? "+" : "";
    return `${prefix}<0.01%`;
  }

  const prefix = value > 0 && signed ? "+" : "";
  return `${prefix}${value.toFixed(decimals)}%`;
}

export interface FormatNumberOptions {
  compact?: boolean;
  decimals?: number;
}

export function formatNumber(
  value: number | null | undefined,
  options?: FormatNumberOptions | number
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "N/A";
  }

  const opts: FormatNumberOptions =
    typeof options === "number" ? { decimals: options } : (options ?? {});
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (abs >= 1_000_000_000_000) {
    return `${sign}${(abs / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (opts.compact && abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  }

  if (opts.decimals !== undefined) {
    return `${sign}${abs.toLocaleString("en-US", {
      minimumFractionDigits: opts.decimals,
      maximumFractionDigits: opts.decimals,
    })}`;
  }

  if (Number.isInteger(abs) || abs >= 1_000) {
    return `${sign}${Math.round(abs).toLocaleString("en-US")}`;
  }
  if (abs >= 10) {
    return `${sign}${abs.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${sign}${abs.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  })}`;
}

export function formatAgeDays(days: number | null | undefined): string {
  if (days === null || days === undefined || !Number.isFinite(days) || days < 0) {
    return "N/A";
  }
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return `${hours}h`;
  }
  if (days < 365) {
    return `${Math.round(days)}d`;
  }
  const years = days / 365;
  return `${years.toFixed(1)}y`;
}

export function formatPlateNumber(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) {
    return "PLATE IV.00";
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const n = Math.max(1, Math.floor(value));
    return `PLATE IV.${String(n).padStart(2, "0")}`;
  }
  const trimmed = String(value).trim();
  if (!trimmed) {
    return "PLATE IV.00";
  }
  if (/^plate\b/i.test(trimmed)) {
    return trimmed.replace(/^plate/i, "PLATE");
  }
  return `PLATE ${trimmed.toUpperCase()}`;
}

export function truncateAddress(
  address: string | null | undefined,
  head = 4,
  tail = 4
): string {
  if (!address) return "N/A";
  const trimmed = address.trim();
  if (trimmed.length <= head + tail + 3) {
    return trimmed;
  }
  return `${trimmed.slice(0, head)}...${trimmed.slice(-tail)}`;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatDateShort(
  input: string | number | Date | null | undefined,
  includeYear = true
): string {
  if (input === null || input === undefined || input === "") {
    return "N/A";
  }

  let date: Date;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === "number") {
    if (!Number.isFinite(input)) return "N/A";
    const ms = input < 1e12 ? input * 1000 : input;
    date = new Date(ms);
  } else {
    date = new Date(input);
  }

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  const month = SHORT_MONTHS[date.getUTCMonth()];
  const day = date.getUTCDate();
  if (!includeYear) {
    return `${month} ${day}`;
  }
  return `${month} ${day}, ${date.getUTCFullYear()}`;
}

export type Lens = "wide" | "zoom" | "ir" | "visible" | "sr";
export type MediaKind = "photo" | "video";

export const LENSES: Lens[] = ["wide", "zoom", "ir", "visible", "sr"];

export const lensLabel: Record<Lens, string> = {
  wide: "มุมกว้าง (W)",
  zoom: "ซูม (Z)",
  ir: "อินฟราเรด (T)",
  visible: "กล้องปกติ (V)",
  sr: "Super-res (S)",
};

/** Pin and chip colours; unknown lens uses `muted`. */
export const lensColor: Record<Lens, string> = {
  wide: "#00B4D8",
  zoom: "#A78BFA",
  ir: "#F97316",
  visible: "#34D399",
  sr: "#FBBF24",
};

export interface MediaFile {
  id: string;
  name: string;
  kind: MediaKind;
  lens: Lens | null;
  aircraft_sn: string | null;
  aircraft_callsign: string | null;
  aircraft_model: string | null;
  rc_sn: string | null;
  flight_id: string | null;
  drone_model_key: string | null;
  payload_model_key: string | null;
  sub_file_type: number | null;
  is_original: boolean;
  lat: number | null;
  lng: number | null;
  absolute_alt: number | null;
  relative_alt: number | null;
  gimbal_yaw: number | null;
  created_time: string | null;
  taken_at: string;
  uploaded_at: string;
  size_bytes: number | null;
  thumb_url: string | null;
  /** Only from GET /media/:id. */
  url?: string;
  download_url?: string;
}

export interface MediaPage {
  items: MediaFile[];
  next_cursor: string | null;
}

export interface MediaPoint {
  id: string;
  lat: number;
  lng: number;
  lens: Lens | null;
  kind: MediaKind;
  aircraft_sn: string | null;
  taken_at: string;
}

export interface MediaFacets {
  aircraft: { sn: string; callsign: string | null; model_name: string | null; count: number }[];
  lenses: { lens: Lens | null; count: number }[];
  total: number;
  oldest: string | null;
  newest: string | null;
}

/** What the filter bar sets. Empty values mean "all". */
export interface MediaFilter {
  lenses: Lens[];
  aircraft: string[];
  kind: MediaKind | "";
  from: string | null; // ISO 8601
  to: string | null;
  bbox: [number, number, number, number] | null; // minLng, minLat, maxLng, maxLat
}

export const emptyFilter: MediaFilter = { lenses: [], aircraft: [], kind: "", from: null, to: null, bbox: null };

import data from "../../data/listings_processed.json";

const labels: Record<string, string> = {
  air_conditioning: "A/C", laundry_in_unit: "In-unit W/D", laundry_on_site: "On-site Laundry",
  furnished: "Furnished", parking: "Parking", gym: "Gym", pets_allowed: "Pet-Friendly",
  near_bus: "Near Bus Stop", internet: "Internet", electric: "Electricity", heat: "Heating",
};
const sources: Record<string, string> = { csp: "CSP Management", modernliving: "Modern Living Rentals", ithacarents: "IthacaRents" };
function label(value: string) {
  return labels[value] ?? value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function dateLabel(value: string | null) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric", day: "numeric" }) : "Contact management";
}

export const listings = Object.values(data).map((row) => ({
  id: row.id,
  title: row.title ?? row.address,
  address: [row.address, row.unit ? `Unit ${row.unit}` : null].filter(Boolean).join(", "),
  city: row.city,
  area: row.area ?? "Contact management",
  price: row.price_per_person as number | null,
  totalRent: row.price_total_monthly as number | null,
  beds: row.bedrooms as number | null,
  baths: row.bathrooms as number | null,
  capacity: row.group_capacity as number | null,
  type: row.rental_type === "sublet" ? "Sublet" : "Lease",
  start: dateLabel(row.lease_start),
  end: dateLabel(row.lease_end),
  length: row.lease_length_months as number | null,
  furnished: row.furnished as boolean | null,
  pets: row.pets_allowed as boolean | null,
  parking: row.parking as boolean | null,
  laundry: row.laundry === "in_unit" ? "In-unit" : row.laundry === "on_site" ? "On-site" : null,
  amenities: [...row.amenities.map(label), ...((row.utilities_included as string[]).includes("heat") ? ["Heating"] : [])],
  utilities: row.utilities_included.map((value) => `${value === "internet" ? "Wi-Fi" : label(value)} Included`),
  source: sources[row.source] ?? row.source,
  sourceUrl: row.source_url,
  photos: [...new Set([row.photo_url, ...(row.photo_urls ?? [])])]
    .filter((url): url is string => typeof url === "string" && url.length > 0),
  scrapedAt: row.scraped_at,
  updated: `Collected ${dateLabel(row.scraped_at.slice(0, 10))}`,
  description: row.description || "Description not provided. Check the original listing.",
  lat: row.latitude as number | null,
  lng: row.longitude as number | null,
  walkMinutes: row.walk_minutes_est as number | null,
  distanceKm: row.distance_to_campus_km as number | null,
  priceGuessed: row.price_basis_guessed,
  availableNow: row.available_now === true,
}));

export type Listing = typeof listings[number];

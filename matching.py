"""
Ithaca Rental Finder — Matching & Ranking Algorithm (v0.1)

Pipeline:
  1. HARD FILTERS   -> eliminate listings that don't meet must-haves
  2. SCORE          -> rank what passed on how well it matches preferences
  3. SORT           -> order by user's chosen sort (recent / price high / low)
"""

import csv
import json
import os
from dataclasses import dataclass, field
from datetime import date, datetime
from enum import Enum
from typing import List, Optional, Tuple

#weights that help us tune what is the most important to a person 

IMPORTANCE_WEIGHTS = {
    "lease_length":           15,
    "amenity_washer_dryer":   10,
    "amenity_ac":              8,
    "amenity_heating":         8,
    "amenity_parking":         7,
    "amenity_furnished":       7,
    "amenity_gym":             5,
    "utility_water":           6,
    "utility_electricity":     8,
    "utility_wifi":            6,
}
WEIGHTS = IMPORTANCE_WEIGHTS


#fixed values: filter doc
class Area(str, Enum):
    NORTH_CAMPUS = "North Campus"
    SOUTH_CAMPUS = "South Campus"
    WEST_CAMPUS  = "West Campus"
    COLLEGETOWN  = "Collegetown"
    DOWNTOWN     = "Downtown"


class RentalType(str, Enum):
    SUBLET = "Sublet"
    LEASED = "Leased"


class SortBy(str, Enum):
    RECENT     = "recent"
    PRICE_HIGH = "price_high"
    PRICE_LOW  = "price_low"


#data shape we need 
@dataclass
class Listing:
    listing_id: str
    source_url: str
    scraped_at: date                        # used for "Recent listing" sort

    # filled in 
    price_per_person: Optional[float] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[float] = None
    lease_start: Optional[date] = None
    lease_end: Optional[date] = None
    area: Optional[Area] = None
    rental_type: Optional[RentalType] = None

    # pref
    has_washer_dryer: Optional[bool] = None
    has_ac: Optional[bool] = None
    has_heating: Optional[bool] = None
    has_parking: Optional[bool] = None
    is_furnished: Optional[bool] = None
    has_gym: Optional[bool] = None

    #pref utilities 
    water_covered: Optional[bool] = None
    electricity_covered: Optional[bool] = None
    wifi_covered: Optional[bool] = None
    group_capacity: Optional[int] = None
    price_basis_guessed: bool = False

    @property
    def lease_length_months(self) -> Optional[int]:
        if self.lease_start and self.lease_end:
            days = (self.lease_end - self.lease_start).days
            return max(1, round(days / 30))
        return None


#multi select fields
@dataclass
class UserPreferences:
    # ----- Hard filters -----
    # price buckets: "<1000", "1000-2000", "2000+"
    price_buckets: List[str] = field(default_factory=list)
    # bedrooms: 1,2,3,4  (4 means "4+")
    bedrooms: List[int] = field(default_factory=list)
    # bathrooms: 1,2,3  (3 means "3+")
    bathrooms: List[float] = field(default_factory=list)
    # start months from filter: 8=Aug, 1=Jan, 5=May, 0="Other" (any other month ok)
    lease_start_months: List[int] = field(default_factory=list)
    # end months: 12=Dec, 5=May, 8=Aug, 0="Other"
    lease_end_months: List[int] = field(default_factory=list)
    preferred_areas: List[Area] = field(default_factory=list)
    rental_types: List[RentalType] = field(default_factory=list)

    # ----- Preferences (nice-to-haves, scored not filtered) -----
    # lease length buckets: "<=6", "9", "12", "12+"
    preferred_lease_lengths: List[str] = field(default_factory=list)
    want_washer_dryer: bool = False
    want_ac: bool = False
    want_heating: bool = False
    want_parking: bool = False
    want_furnished: bool = False
    want_gym: bool = False
    want_water_covered: bool = False
    want_electricity_covered: bool = False
    want_wifi_covered: bool = False

    sort_by: SortBy = SortBy.RECENT
    group_size: Optional[int] = None


# --------------------------------------------------------------------------

def _price_in_bucket(price: float, bucket: str) -> bool:
    if bucket == "<1000":      return price < 1000
    if bucket == "1000-2000":  return 1000 <= price <= 2000
    if bucket == "2000+":      return price > 2000
    return False


def _matches_bed_count(listing_val: int, user_choices: List[int], plus_threshold: int) -> bool:
    """Checkbox match where the top choice is a '+' bucket (e.g. 4 means 4+)."""
    for choice in user_choices:
        if choice == plus_threshold and listing_val >= plus_threshold:
            return True
        if listing_val == choice:
            return True
    return False


def _matches_bath_count(listing_val: float, user_choices: List[float], plus_threshold: float) -> bool:
    for choice in user_choices:
        if choice == plus_threshold and listing_val >= plus_threshold:
            return True
        if listing_val == choice:
            return True
    return False


def _month_passes(listing_month: int, user_months: List[int], standard_months=(8, 1, 5)) -> bool:
    """0 in user_months means 'Other' was selected — any month not in the standard
    list is acceptable. If 0 is selected alongside specific months, both sets pass."""
    if listing_month in user_months:
        return True
    if 0 in user_months and listing_month not in standard_months:
        return True
    return False


def passes_hard_filters(listing: Listing, prefs: UserPreferences) -> bool:
    """True if the listing survives every active hard filter."""
    if prefs.group_size is not None:
        if prefs.group_size < 1:
            raise ValueError("Group size must be at least 1")
        if listing.group_capacity is None or listing.group_capacity < prefs.group_size:
            return False
    # Price
    if prefs.price_buckets:
        if listing.price_per_person is None:
            return False
        if not any(_price_in_bucket(listing.price_per_person, b) for b in prefs.price_buckets):
            return False

    # Bedrooms (4 = 4+)
    if prefs.bedrooms:
        if listing.bedrooms is None:
            return False
        if not _matches_bed_count(listing.bedrooms, prefs.bedrooms, plus_threshold=4):
            return False

    # Bathrooms (3 = 3+)
    if prefs.bathrooms:
        if listing.bathrooms is None:
            return False
        if not _matches_bath_count(listing.bathrooms, prefs.bathrooms, plus_threshold=3):
            return False

    # Lease start month
    if prefs.lease_start_months:
        if listing.lease_start is None:
            return False
        if not _month_passes(listing.lease_start.month, prefs.lease_start_months):
            return False

    # Lease end month
    if prefs.lease_end_months:
        if listing.lease_end is None:
            return False
        if not _month_passes(listing.lease_end.month, prefs.lease_end_months, (12, 5, 8)):
            return False

    # Area
    if prefs.preferred_areas:
        if listing.area is None or listing.area not in prefs.preferred_areas:
            return False

    # Rental type
    if prefs.rental_types:
        if listing.rental_type is None or listing.rental_type not in prefs.rental_types:
            return False

    return True


# --------------------------------------------------------------------------
# SCORING (preferences only — hard filters already passed)
# Returns 0-100, normalized against the max possible for the user's active prefs.
# --------------------------------------------------------------------------
def _lease_length_match(months: int, bucket: str) -> float:
    """1.0 = perfect bucket fit, degrading to 0 as it drifts."""
    if bucket == "<=6":
        return 1.0 if months <= 6 else max(0.0, 1 - (months - 6) * 0.15)
    if bucket == "9":
        return max(0.0, 1 - abs(months - 9) * 0.25)
    if bucket == "12":
        return max(0.0, 1 - abs(months - 12) * 0.2)
    if bucket == "12+":
        return 1.0 if months >= 12 else max(0.0, 1 - (12 - months) * 0.2)
    return 0.0


def score_listing(listing: Listing, prefs: UserPreferences) -> float:
    earned = 0.0
    possible = 0.0

    # Lease length preference — take best matching bucket if user picked several
    if prefs.preferred_lease_lengths:
        w = WEIGHTS["lease_length"]
        possible += w
        if listing.lease_length_months is not None:
            best = max(
                _lease_length_match(listing.lease_length_months, b)
                for b in prefs.preferred_lease_lengths
            )
            earned += w * best

    # Boolean amenity / utility preferences
    def _bool_pref(want: bool, listing_has: Optional[bool], weight_key: str):
        nonlocal earned, possible
        if not want:
            return
        w = WEIGHTS[weight_key]
        possible += w
        if listing_has is True:
            earned += w
        # None (unknown) and False both earn 0; we don't penalize unknowns further

    _bool_pref(prefs.want_washer_dryer,       listing.has_washer_dryer,    "amenity_washer_dryer")
    _bool_pref(prefs.want_ac,                 listing.has_ac,              "amenity_ac")
    _bool_pref(prefs.want_heating,            listing.has_heating,         "amenity_heating")
    _bool_pref(prefs.want_parking,            listing.has_parking,         "amenity_parking")
    _bool_pref(prefs.want_furnished,          listing.is_furnished,        "amenity_furnished")
    _bool_pref(prefs.want_gym,                listing.has_gym,             "amenity_gym")
    _bool_pref(prefs.want_water_covered,      listing.water_covered,       "utility_water")
    _bool_pref(prefs.want_electricity_covered,listing.electricity_covered, "utility_electricity")
    _bool_pref(prefs.want_wifi_covered,       listing.wifi_covered,        "utility_wifi")

    # User had no preferences active — everything that passed hard filters is equal
    if possible == 0:
        return 100.0
    return (earned / possible) * 100


#sort results 
def _sort_scored(scored: List[Tuple[Listing, float]], sort_by: SortBy) -> List[Tuple[Listing, float]]:
    if sort_by == SortBy.PRICE_LOW:
        # None prices sink to the bottom
        return sorted(scored, key=lambda x: (x[0].price_per_person is None,
                                             x[0].price_per_person or 0))
    if sort_by == SortBy.PRICE_HIGH:
        return sorted(scored, key=lambda x: -(x[0].price_per_person or 0))
    if sort_by == SortBy.RECENT:
        # Match quality first, then recency as tiebreaker
        return sorted(scored, key=lambda x: (-x[1], -x[0].scraped_at.toordinal()))
    return scored


#entry 
def match_listings(listings: List[Listing], prefs: UserPreferences) -> List[Tuple[Listing, float]]:
    """Filter -> score -> sort. Returns [(listing, score 0-100), ...]."""
    passed = [l for l in listings if passes_hard_filters(l, prefs)]
    scored = [(l, score_listing(l, prefs)) for l in passed]
    return _sort_scored(scored, prefs.sort_by)


def _parse_bool(val: Optional[str]) -> Optional[bool]:
    if val is None or val.strip() == "":
        return None
    cleaned = val.strip().lower()
    if cleaned in ("true", "1", "t", "yes", "y"):
        return True
    if cleaned in ("false", "0", "f", "no", "n"):
        return False
    return None


def _parse_date(val: Optional[str]) -> Optional[date]:
    if not val or val.strip() == "":
        return None
    val = val.strip()
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(val, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Could not parse date: {val}")


def load_listings_from_json(json_path=None):
    if json_path is None:
        json_path = os.path.join(os.path.dirname(__file__), "data", "listings_processed.json")
    with open(json_path, encoding="utf-8") as file:
        rows = json.load(file)
    listings = []
    for listing_id, row in rows.items():
        amenities = row["amenities"]
        utilities = row["utilities_included"]
        listing = Listing(
            listing_id=listing_id,
            source_url=row["source_url"],
            scraped_at=datetime.fromisoformat(row["scraped_at"].replace("Z", "+00:00")).date(),
            price_per_person=row.get("price_per_person"),
            bedrooms=row.get("bedrooms"),
            bathrooms=row.get("bathrooms"),
            lease_start=_parse_date(row.get("lease_start")),
            lease_end=_parse_date(row.get("lease_end")),
            area=Area(row["area"]) if row.get("area") else None,
            rental_type={"rental": RentalType.LEASED, "sublet": RentalType.SUBLET}.get(row.get("rental_type")),
            has_washer_dryer=True if row.get("laundry") in ("in_unit", "on_site") else None,
            has_ac=True if "air_conditioning" in amenities else None,
            has_heating=True if "heat" in utilities else None,
            has_parking=row.get("parking"),
            is_furnished=row.get("furnished"),
            has_gym=True if "gym" in amenities else None,
            water_covered=True if "water" in utilities else None,
            electricity_covered=True if "electric" in utilities else None,
            wifi_covered=True if "internet" in utilities else None,
            group_capacity=row.get("group_capacity"),
            price_basis_guessed=row.get("price_basis_guessed", False),
        )
        listings.append(listing)
    return listings


def load_listings_from_csv(csv_path: Optional[str] = None) -> List[Listing]:
    """Helper to load listings from CSV (defaults to test/mock_listings.csv)."""
    if csv_path is None:
        csv_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "test", "mock_listings.csv")

    listings: List[Listing] = []
    with open(csv_path, mode="r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            area_val = row.get("area", "").strip()
            area_enum = None
            if area_val:
                try:
                    area_enum = Area(area_val)
                except ValueError:
                    for a in Area:
                        if a.value.lower() == area_val.lower():
                            area_enum = a
                            break

            rental_type_val = row.get("rental_type", "").strip()
            rental_type_enum = None
            if rental_type_val:
                try:
                    rental_type_enum = RentalType(rental_type_val)
                except ValueError:
                    for rt in RentalType:
                        if rt.value.lower() == rental_type_val.lower():
                            rental_type_enum = rt
                            break

            price_str = row.get("price_per_person", "").strip()
            price_val = float(price_str) if price_str else None

            beds_str = row.get("bedrooms", "").strip()
            beds_val = int(beds_str) if beds_str else None

            baths_str = row.get("bathrooms", "").strip()
            baths_val = float(baths_str) if baths_str else None

            scraped_at_val = _parse_date(row.get("scraped_at"))
            if scraped_at_val is None:
                scraped_at_val = date.today()

            listing = Listing(
                listing_id=row["listing_id"].strip(),
                source_url=row.get("source_url", "").strip(),
                scraped_at=scraped_at_val,
                price_per_person=price_val,
                bedrooms=beds_val,
                bathrooms=baths_val,
                lease_start=_parse_date(row.get("lease_start")),
                lease_end=_parse_date(row.get("lease_end")),
                area=area_enum,
                rental_type=rental_type_enum,
                has_washer_dryer=_parse_bool(row.get("has_washer_dryer")),
                has_ac=_parse_bool(row.get("has_ac")),
                has_heating=_parse_bool(row.get("has_heating")),
                has_parking=_parse_bool(row.get("has_parking")),
                is_furnished=_parse_bool(row.get("is_furnished")),
                has_gym=_parse_bool(row.get("has_gym")),
                water_covered=_parse_bool(row.get("water_covered")),
                electricity_covered=_parse_bool(row.get("electricity_covered")),
                wifi_covered=_parse_bool(row.get("wifi_covered")),
            )
            listings.append(listing)

    return listings


# --------------------------------------------------------------------------
# TEST — run `python matching.py` to see it work on mock data
# --------------------------------------------------------------------------
if __name__ == "__main__":
    sample_listings = [
        Listing(
            listing_id="L001", source_url="https://example.com/1",
            scraped_at=date(2026, 10, 1),
            price_per_person=1200, bedrooms=3, bathrooms=2.0,
            lease_start=date(2027, 8, 15), lease_end=date(2028, 8, 14),
            area=Area.COLLEGETOWN, rental_type=RentalType.LEASED,
            has_washer_dryer=True, has_ac=False, has_heating=True,
            has_parking=True, is_furnished=True, has_gym=False,
            water_covered=True, electricity_covered=False, wifi_covered=True,
        ),
        Listing(
            listing_id="L002", source_url="https://example.com/2",
            scraped_at=date(2026, 10, 3),
            price_per_person=950, bedrooms=2, bathrooms=1.0,
            lease_start=date(2027, 8, 1), lease_end=date(2028, 5, 31),
            area=Area.COLLEGETOWN, rental_type=RentalType.LEASED,
            has_washer_dryer=False, has_ac=True, has_heating=True,
            has_parking=False, is_furnished=False, has_gym=False,
            water_covered=True, electricity_covered=True, wifi_covered=False,
        ),
        Listing(
            listing_id="L003", source_url="https://example.com/3",
            scraped_at=date(2026, 10, 2),
            price_per_person=1800, bedrooms=4, bathrooms=3.0,
            lease_start=date(2027, 1, 1), lease_end=date(2027, 5, 31),
            area=Area.DOWNTOWN, rental_type=RentalType.SUBLET,
            has_washer_dryer=True, has_ac=True, has_heating=True,
            has_parking=True, is_furnished=True, has_gym=True,
            water_covered=True, electricity_covered=True, wifi_covered=True,
        ),
        Listing(
            listing_id="L004", source_url="https://example.com/4",
            scraped_at=date(2026, 10, 4),
            price_per_person=1500, bedrooms=3, bathrooms=2.0,
            lease_start=date(2027, 8, 20), lease_end=date(2028, 8, 19),
            area=Area.COLLEGETOWN, rental_type=RentalType.LEASED,
            has_washer_dryer=True, has_ac=True, has_heating=True,
            has_parking=False, is_furnished=False, has_gym=False,
            water_covered=False, electricity_covered=False, wifi_covered=True,
        ),
    ]

    user_prefs = UserPreferences(
        price_buckets=["<1000", "1000-2000"],
        bedrooms=[2, 3],
        bathrooms=[1, 2],
        preferred_areas=[Area.COLLEGETOWN],
        rental_types=[RentalType.LEASED],
        preferred_lease_lengths=["12"],
        want_washer_dryer=True,
        want_heating=True,
        want_wifi_covered=True,
        sort_by=SortBy.RECENT,
    )

    results = match_listings(sample_listings, user_prefs)
    print(f"\nMatched {len(results)} of {len(sample_listings)} listings:\n")
    for listing, score in results:
        print(f"  {listing.listing_id} | ${listing.price_per_person:>6.0f}/person | "
              f"{listing.bedrooms}bd/{listing.bathrooms}ba | "
              f"{listing.area.value:<12} | match: {score:5.1f}/100")
    print()

# Ithaca Rental Finder — Matching Algorithm README

**File:** `matching_algorithm.py` · **Version:** 0.1 · **Owners:** Shannon + Anamitra

A base algorithm for the Ithaca Rental Finder. It takes scraped rental listings
and a user's filter inputs, drops the ones that don't meet must-haves, scores
the rest on preferences, and sorts them. Built to be easy to tune and easy to
test on preliminary scrapes — not optimized for huge scale yet.

---

## 1. The 30-Second Version

```
scraped listings  +  user filter inputs
          │
          ▼
   ┌──────────────┐
   │ HARD FILTERS │  drop listings that fail any must-have
   └──────┬───────┘
          ▼
   ┌──────────────┐
   │    SCORE     │  rate the survivors 0–100 on preferences
   └──────┬───────┘
          ▼
   ┌──────────────┐
   │     SORT     │  by Recent / Price High / Price Low
   └──────┬───────┘
          ▼
   ranked list of (listing, match score)
```

One entry point: `match_listings(listings, prefs)` → `[(Listing, score), ...]`.

---

## 2. Running It

```bash
python matching_algorithm.py
```

That runs the demo at the bottom of the file: 4 mock listings, a sample user
preference set, prints the ranked results. Use that block as a template for
your own tests.

---

## 3. The Two Data Shapes

### `Listing` — what each scraped row should become

Every scraped listing needs to be converted into a `Listing` dataclass before
feeding it into the algorithm. Fields are all `Optional` — if the scraper
can't find something, leave it as `None` and the algorithm will handle it
safely (fails the filter if the filter needs it, scores 0 if it was a preference).

| Field | Type | Notes |
|---|---|---|
| `listing_id` | str | required — unique id |
| `source_url` | str | required — where it came from |
| `scraped_at` | date | required — used for "Recent" sort |
| `price_per_person` | float | monthly rent per person |
| `bedrooms` | int | |
| `bathrooms` | float | 1.5, 2.5 etc. allowed |
| `lease_start` / `lease_end` | date | used for date filters AND to derive lease length |
| `area` | Area enum | North Campus / South Campus / West Campus / Collegetown / Downtown |
| `rental_type` | RentalType enum | Sublet / Leased |
| `has_washer_dryer`, `has_ac`, `has_heating`, `has_parking`, `is_furnished`, `has_gym` | bool | amenities |
| `water_covered`, `electricity_covered`, `wifi_covered` | bool | utilities |

Note: `Listing.lease_length_months` is a derived property — if `lease_start`
and `lease_end` are both set, it calculates length automatically. Scrapers
don't need to compute this.

### `UserPreferences` — what the filter UI produces

Multi-select fields are lists. **Empty list = user didn't filter on that
field**, so the algorithm skips that check entirely.

```python
UserPreferences(
    # Hard filters
    price_buckets=["<1000", "1000-2000"],   # strings matching the checkboxes
    bedrooms=[2, 3],                         # 4 means "4+"
    bathrooms=[1, 2],                        # 3 means "3+"
    lease_start_months=[8, 1],               # 8=Aug, 1=Jan, 5=May, 0="Other"
    lease_end_months=[5, 8],                 # 12=Dec, 5=May, 8=Aug, 0="Other"
    preferred_areas=[Area.COLLEGETOWN],
    rental_types=[RentalType.LEASED],

    # Preferences
    preferred_lease_lengths=["12"],          # "<=6", "9", "12", "12+"
    want_washer_dryer=True,
    want_ac=True,
    want_heating=True,
    want_parking=False,
    want_furnished=False,
    want_gym=False,
    want_water_covered=True,
    want_electricity_covered=False,
    want_wifi_covered=True,

    sort_by=SortBy.RECENT,
)
```

---

## 4. How Hard Filters Work

A listing has to clear **every** active hard filter or it gets dropped before
scoring. If the user didn't select any options for a field (empty list), that
field isn't checked at all.

**Price buckets** — listing passes if its price falls into any of the user's
selected buckets (`<1000`, `1000-2000`, `2000+`).

**Bedrooms / Bathrooms** — exact match, except the top option is a `+` bucket
(e.g. picking `4` matches 4, 5, 6+ bedrooms).

**Lease start/end months** — listing's month has to be in the user's list.
`0` in the list means "Other" was selected, which acts as a wildcard for any
non-standard month.

**Area / Rental type** — simple inclusion check.

If a listing is **missing** a field the user filtered on (e.g. filter requires
Collegetown but the scrape didn't capture area), the listing fails that filter.
Better to drop it than show something that might not match.

---

## 5. How Scoring Works

Only listings that passed hard filters get scored. Each preference the user
turned on contributes to both the **earned** points (what the listing got)
and the **possible** points (what it could have gotten). Final score is:

```
score = (earned / possible) * 100
```

This normalization matters: a user who only cares about W/D and heating gets
scores on the same 0–100 scale as a user who selected every amenity. If a
user had no preferences active at all, every listing that passed hard filters
scores 100.

### Weights

All weights live in the `WEIGHTS` dict at the top of the file:

```python
WEIGHTS = {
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
```

Numbers are relative — doubling W/D from 10 to 20 makes it twice as influential.
Starting values are rough intuition; tune them once we have real listings and
can eyeball whether the ranking makes sense.

### Lease length matching (the one non-trivial piece)

Lease length isn't a yes/no match — the listing's actual length (in months)
is compared against the user's preferred bucket, and we award partial credit
if it's close:

- **`<=6`** — 1.0 if ≤6 months, falls off 0.15 per month over 6
- **`9`** — 1.0 at 9 months, falls off 0.25 per month of drift
- **`12`** — 1.0 at 12 months, falls off 0.2 per month of drift
- **`12+`** — 1.0 if ≥12 months, falls off 0.2 per month under 12

So a 10-month lease, user wants "12" → `1 - 2*0.2 = 0.6` → earns 60% of the
lease-length weight. If the user picked multiple buckets, we take the best match.

### Boolean preferences (amenities + utilities)

Straightforward: user wants it, listing has it → full weight. User wants it,
listing doesn't have it OR info is missing → 0 points. We don't double-penalize
unknown data (`None`) vs. known-false (`False`) — missing scrape data would
unfairly tank listings otherwise.

---

## 6. Sorting

Three sort options straight from the filter design:

- **Recent** — newest `scraped_at` first, but match score is the primary key.
  So best-matching listings float up, and among equally-matched listings the
  more recently scraped ones come first.
- **Price Low** — cheapest first (listings with no price sink to the bottom).
- **Price High** — most expensive first.

---

## 7. Example End-to-End

```python
from matching_algorithm import (
    Listing, UserPreferences, Area, RentalType, SortBy, match_listings
)
from datetime import date

# 1. Convert scraped data into Listing objects (scraper team does this)
listings = [
    Listing(
        listing_id="L001",
        source_url="https://rentcollegepads.com/foo",
        scraped_at=date(2026, 10, 1),
        price_per_person=1200,
        bedrooms=3, bathrooms=2.0,
        lease_start=date(2027, 8, 15), lease_end=date(2028, 8, 14),
        area=Area.COLLEGETOWN, rental_type=RentalType.LEASED,
        has_washer_dryer=True, has_heating=True, wifi_covered=True,
        # ... other fields default to None if unknown
    ),
    # ... more listings
]

# 2. Build UserPreferences from the filter UI
prefs = UserPreferences(
    price_buckets=["1000-2000"],
    bedrooms=[3],
    preferred_areas=[Area.COLLEGETOWN],
    rental_types=[RentalType.LEASED],
    preferred_lease_lengths=["12"],
    want_washer_dryer=True,
    want_heating=True,
    want_wifi_covered=True,
    sort_by=SortBy.RECENT,
)

# 3. Run it
results = match_listings(listings, prefs)

# results is [(Listing, score), ...] already sorted
for listing, score in results:
    print(f"{listing.listing_id}: {score:.1f}/100")
```

---

## 8. What's NOT in v0.1 (and why)

Deliberately left out so we can ship something testable:

- **Exact price-range support** — filter design uses buckets, not ranges. Easy
  to add min/max later.
- **Distance to campus / bus stops** — not in the finalized filter table yet.
  Add a `distance_to_campus_miles` field on `Listing` and a weight for it when
  the data team confirms how distance is being measured.
- **Deduplication** — same listing scraped from two sources will appear twice.
  This is a Risk Matrix item (duplicate data); handled upstream in the data
  pipeline, not here.
- **Caching / performance tuning** — single-pass filter → single-pass score →
  single sort. Fine for a few thousand listings. If we start pushing tens of
  thousands we'd want to index on hard-filter fields first.
- **User-submitted listing validation** — same shape, but we'd want a
  trust/verified flag feeding into either a hard filter or the score.

---

## 9. Suggested Next Steps

1. Scraper team: write adapters that convert each source
   (College Pads, IthacaRents, Craigslist, etc.) into `Listing` objects.
2. Run the algorithm on ~50 real scraped listings and eyeball whether the
   top-ranked results actually feel right. Adjust `WEIGHTS` to taste.
3. Write a small test file (`test_matching.py`) with edge cases: missing
   fields, no preferences selected, every filter maxed out, etc.
4. Decide where distance-to-campus data comes from and wire it in.

---

## 10. File Layout

```
info4125_housing_hub/
├── matching.py                  # algorithm implementation & CSV loader
│   ├── WEIGHTS                  # tunable scoring weights
│   ├── Area, RentalType, SortBy # enums
│   ├── Listing                  # scraped-listing data shape
│   ├── UserPreferences          # filter-UI output shape
│   ├── passes_hard_filters()    # step 1
│   ├── score_listing()          # step 2
│   ├── _sort_scored()           # step 3
│   ├── match_listings()         # main entry point
│   └── load_listings_from_csv() # helper to load CSV into Listing objects
├── test/
│   ├── mock_listings.csv        # 35 mock listings covering all filters & edge cases
│   ├── load_mock_data.py        # CSV loading utility
│   ├── test_matching.py         # 11 unit tests for filters, scoring, and sorting
│   └── demo.py                  # multi-persona matching demonstration
├── frontend/                    # React / Vite frontend
└── docs.md                      # system documentation
```

### Running Tests and Demos

```bash
# Run the unit test suite
python3 test/test_matching.py

# Run the multi-persona matching demo on mock data
python3 test/demo.py
```
## Real data preprocessing

Run from the project folder:

```bash
python3 preprocess.py
python3 -m unittest discover -s test -v
```

`preprocess.py` reads `data/listings_2026-10-19.json` and writes
`data/listings_processed.json`. 

The output is an object keyed by the original string `id`. There are 307
residential listings. Duplicate IDs
raise an error.

`group_capacity` assumes one person per bedroom, with capacity one for a
studio or a single-room listing. 
The `group_size` filter requires capacity at least that size.

```python
from matching import load_listings_from_json, match_listings, UserPreferences, SortBy

listings = load_listings_from_json()
results = match_listings(
    listings,
    UserPreferences(group_size=4, sort_by=SortBy.PRICE_LOW),
)
for listing, score in results:
    print(listing.listing_id, listing.price_per_person, score)
```
## Run locally

Clone and install once:

```bash
git clone --branch data_processing https://github.com/anamitra-rawat/info4125_housing_hub.git
cd info4125_housing_hub
npm ci --prefix frontend
```

From the project folder, start the Python API in terminal 1:

```bash
python3 server.py
```

Open terminal 2 in the same project folder and start the frontend:

```bash
npm run dev --prefix frontend -- --host 127.0.0.1
```

Open http://127.0.0.1:5173/. Keep both terminals running. Press Ctrl+C in each
to stop. No extra Python packages are required.

Only after changing the source data, regenerate it with `python3 preprocess.py`.

Optional checks:

```bash
python3 -m unittest discover -s test -v
npm run build --prefix frontend
```
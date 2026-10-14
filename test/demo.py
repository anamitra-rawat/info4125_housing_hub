import os
import sys

# Ensure repo root and test folder are in path
TEST_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(TEST_DIR)
if TEST_DIR not in sys.path:
    sys.path.insert(0, TEST_DIR)
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from matching import Area, RentalType, SortBy, UserPreferences, match_listings
from load_mock_data import load_listings_from_csv


def print_matches(title: str, results, total_count: int):
    print("=" * 80)
    print(f"SCENARIO: {title}")
    print(f"Matched {len(results)} of {total_count} listings")
    print("-" * 80)
    print(f"{'ID':<6} | {'Price/mo':<10} | {'Beds/Baths':<10} | {'Area':<14} | {'Type':<8} | {'Score':<7} | {'Title'}")
    print("-" * 80)
    for listing, score in results[:5]:  # show top 5
        price_str = f"${listing.price_per_person:.0f}" if listing.price_per_person else "N/A"
        bb_str = f"{listing.bedrooms}bd/{listing.bathrooms}ba"
        area_str = listing.area.value if listing.area else "N/A"
        type_str = listing.rental_type.value if listing.rental_type else "N/A"
        print(f"{listing.listing_id:<6} | {price_str:<10} | {bb_str:<10} | {area_str:<14} | {type_str:<8} | {score:5.1f}% | {listing.source_url.split('/')[-1]}")
    if len(results) > 5:
        print(f"... and {len(results) - 5} more matches")
    print()


def run_scenarios():
    listings = load_listings_from_csv()
    total = len(listings)
    print(f"\nLoaded {total} mock listings from test/mock_listings.csv\n")

    # Scenario 1: Collegetown 3-4 Bedroom Leased Apartment
    s1_prefs = UserPreferences(
        price_buckets=["1000-2000"],
        bedrooms=[3, 4],
        preferred_areas=[Area.COLLEGETOWN],
        rental_types=[RentalType.LEASED],
        preferred_lease_lengths=["12"],
        want_washer_dryer=True,
        want_ac=True,
        want_heating=True,
        want_wifi_covered=True,
        sort_by=SortBy.RECENT,
    )
    s1_results = match_listings(listings, s1_prefs)
    print_matches("Collegetown 3-4 Bedroom Lease ($1000-$2000/person, 12mo, W/D, AC, Wifi)", s1_results, total)

    # Scenario 2: Spring Sublet under $1000/person
    s2_prefs = UserPreferences(
        price_buckets=["<1000"],
        rental_types=[RentalType.SUBLET],
        lease_start_months=[1],  # Jan
        lease_end_months=[5],    # May
        preferred_lease_lengths=["<=6"],
        want_furnished=True,
        want_wifi_covered=True,
        sort_by=SortBy.PRICE_LOW,
    )
    s2_results = match_listings(listings, s2_prefs)
    print_matches("Spring Sublet Under $1,000 (Jan-May, Furnished, Wifi, Cheapest First)", s2_results, total)

    # Scenario 3: Luxury Apartment ($2000+) with Gym, Parking, A/C
    s3_prefs = UserPreferences(
        price_buckets=["2000+"],
        want_gym=True,
        want_parking=True,
        want_ac=True,
        want_washer_dryer=True,
        sort_by=SortBy.RECENT,
    )
    s3_results = match_listings(listings, s3_prefs)
    print_matches("Luxury Apartment ($2,000+, Gym, Parking, AC, W/D)", s3_results, total)


if __name__ == "__main__":
    run_scenarios()

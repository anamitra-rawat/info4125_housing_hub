import os
import sys

# Ensure repository root is on sys.path
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from matching import Area, Listing, RentalType, load_listings_from_csv

if __name__ == "__main__":
    listings = load_listings_from_csv()
    print(f"Successfully loaded {len(listings)} listings from mock_listings.csv.")
    for l in listings[:5]:
        print(f" - {l.listing_id}: {l.area} | {l.rental_type} | ${l.price_per_person} | {l.bedrooms}bd/{l.bathrooms}ba | Length: {l.lease_length_months} mos")

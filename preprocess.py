import argparse
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent
DEFAULT_INPUT = ROOT / 'data/listings_2026-10-19.json'
DEFAULT_OUTPUT = ROOT / 'data/listings_processed.json'
COMMERCIAL_IDS = {'csp:76905', 'csp:78634'}


def infer_area(latitude, longitude):
    """Map Ithaca/Cornell coordinates to one of the five housing areas."""
    if latitude is None or longitude is None:
        return None
    if (latitude >= 42.4510 and longitude >= -76.4955) or latitude >= 42.4580:
        return 'North Campus'
    if latitude < 42.4375:
        return 'South Campus'
    if longitude >= -76.4908 and latitude <= 42.4430:
        return 'Collegetown'
    if longitude >= -76.4945 and latitude >= 42.4415:
        return 'West Campus'
    return 'Downtown'


def process_listings(rows):
    listings = {}
    for row in rows:
        listing_id = row['id'].strip()
        if listing_id in COMMERCIAL_IDS:
            continue
        if not listing_id or listing_id in listings:
            raise ValueError(f'Missing or duplicate id: {listing_id}')

        listing = row.copy()
        for key in ['listed_by', 'contact_phone', 'contact_email', 'contact_url']:
            listing.pop(key, None)
        listing['id'] = listing_id
        for key, value in listing.items():
            if isinstance(value, str):
                listing[key] = value.strip() or None
        for key in ['amenities', 'utilities_included', 'raw_features', 'data_quality_flags']:
            values = listing.get(key) or []
            if not isinstance(values, list):
                raise ValueError(f'{listing_id}: {key} must be a list')
            listing[key] = list(dict.fromkeys(values))

        beds = listing.get('bedrooms')
        if beds is not None:
            if beds < 0 or int(beds) != beds:
                raise ValueError(f'{listing_id}: invalid bedrooms')
            listing['bedrooms'] = int(beds)
        if listing.get('space_type') == 'room':
            capacity = 1
        elif beds is not None:
            capacity = max(1, int(beds))
        else:
            capacity = None
        listing['group_capacity'] = capacity
        listing['price_basis_guessed'] = 'price_basis_guessed' in listing['data_quality_flags']
        listing['title'] = listing.get('title') or listing.get('address')
        listing['area'] = listing.get('area') or infer_area(listing.get('latitude'), listing.get('longitude'))
        listings[listing_id] = listing
    return listings


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input', nargs='?', type=Path, default=DEFAULT_INPUT)
    parser.add_argument('output', nargs='?', type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    with args.input.open(encoding='utf-8') as file:
        rows = json.load(file)
    listings = process_listings(rows)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open('w', encoding='utf-8') as file:
        json.dump(listings, file, indent=2, ensure_ascii=False, allow_nan=False)
        file.write('\n')
    print(f'Saved {len(listings)} listings to {args.output} ({len(rows) - len(listings)} removed)')


if __name__ == '__main__':
    main()

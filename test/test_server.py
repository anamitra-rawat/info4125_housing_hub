import unittest
from datetime import date
from unittest.mock import patch

from matching import Area, Listing, SortBy, UserPreferences, _month_passes, load_listings_from_json, match_listings
from server import get_matches


class TestMatchingAPI(unittest.TestCase):
    def test_real_results_match_python(self):
        data = {'group_size': 4, 'sort_by': 'price_low', 'want_parking': True}
        expected = match_listings(load_listings_from_json(), UserPreferences(
            group_size=4, sort_by=SortBy.PRICE_LOW, want_parking=True))
        self.assertEqual(get_matches(data), [
            {'id': listing.listing_id, 'score': score} for listing, score in expected])

    def test_other_months(self):
        self.assertFalse(_month_passes(8, [0]))
        self.assertFalse(_month_passes(5, [0]))
        self.assertTrue(_month_passes(6, [0]))
        self.assertTrue(_month_passes(8, [0, 8]))
        self.assertFalse(_month_passes(12, [0], (12, 5, 8)))
        self.assertTrue(_month_passes(1, [0], (12, 5, 8)))

    def test_homepage_area_and_lease_end_filters(self):
        scraped_at = date(2026, 10, 19)
        listings = [
            Listing('match', 'https://example.com', scraped_at, area=Area.COLLEGETOWN,
                    lease_end=date(2027, 5, 1)),
            Listing('other-area', 'https://example.com', scraped_at, area=Area.DOWNTOWN,
                    lease_end=date(2027, 5, 1)),
            Listing('other-end', 'https://example.com', scraped_at, area=Area.COLLEGETOWN,
                    lease_end=date(2027, 8, 1)),
            Listing('unknown-end', 'https://example.com', scraped_at, area=Area.COLLEGETOWN),
        ]
        with patch('server.load_listings_from_json', return_value=listings):
            results = get_matches({
                'lease_end_months': [5],
                'preferred_areas': ['Collegetown'],
            })
        self.assertEqual([row['id'] for row in results], ['match'])

    def test_invalid_preferences(self):
        for data in [{'group_size': 0}, {'group_size': True}, {'sort_by': 'bad'},
                     {'want_parking': 'yes'}, {'bedrooms': '4'}, {'extra': 1},
                     {'lease_end_months': [13]}, {'preferred_areas': ['Unknown']}]:
            with self.assertRaises(ValueError):
                get_matches(data)

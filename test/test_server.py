import unittest

from matching import SortBy, UserPreferences, _month_passes, load_listings_from_json, match_listings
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

    def test_invalid_preferences(self):
        for data in [{'group_size': 0}, {'group_size': True}, {'sort_by': 'bad'},
                     {'want_parking': 'yes'}, {'bedrooms': '4'}, {'extra': 1}]:
            with self.assertRaises(ValueError):
                get_matches(data)

import json
import unittest
from pathlib import Path

from matching import Area, SortBy, UserPreferences, load_listings_from_json, match_listings
from preprocess import DEFAULT_INPUT, process_listings


class TestPreprocessing(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with DEFAULT_INPUT.open() as file:
            cls.raw = json.load(file)
        cls.processed = process_listings(cls.raw)

    def test_real_data(self):
        self.assertEqual(len(self.processed), 307)
        self.assertNotIn('csp:76905', self.processed)
        self.assertNotIn('csp:78634', self.processed)
        self.assertEqual(max(row['group_capacity'] or 0 for row in self.processed.values()), 19)
        valid_areas = {area.value for area in Area}
        for row in self.raw:
            if row['id'] not in self.processed:
                continue
            cleaned = self.processed[row['id']]
            for key in ['price_per_person', 'furnished', 'pets_allowed', 'laundry', 'parking', 'lease_end', 'sqft']:
                self.assertEqual(cleaned[key], row[key])
            self.assertIn(cleaned['area'], valid_areas)
            self.assertIsInstance(cleaned['amenities'], list)
            self.assertEqual(cleaned['price_basis_guessed'], 'price_basis_guessed' in row['data_quality_flags'])
            if row['space_type'] == 'room':
                self.assertEqual(cleaned['group_capacity'], 1)

    def test_duplicate_id(self):
        with self.assertRaises(ValueError):
            process_listings([self.raw[0], self.raw[0]])

    def test_matching_real_data(self):
        listings = load_listings_from_json()
        self.assertEqual(len(listings), 307)
        for area in Area:
            self.assertTrue(match_listings(listings, UserPreferences(preferred_areas=[area])))
        results = match_listings(listings, UserPreferences(group_size=10, sort_by=SortBy.PRICE_LOW))
        self.assertTrue(results)
        self.assertTrue(all(row.group_capacity >= 10 for row, score in results))
        prices = [row.price_per_person for row, score in results]
        self.assertEqual(prices, sorted(prices))
        self.assertFalse(match_listings(listings, UserPreferences(group_size=20)))
        unknown = next(row for row in listings if row.listing_id == 'csp:87384')
        self.assertIsNone(unknown.is_furnished)
        self.assertIsNone(unknown.lease_length_months)


if __name__ == '__main__':
    unittest.main()

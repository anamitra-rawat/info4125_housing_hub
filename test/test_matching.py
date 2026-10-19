import os
import sys
import unittest
from datetime import date

# Ensure repo root and test folder are accessible
TEST_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(TEST_DIR)
if TEST_DIR not in sys.path:
    sys.path.insert(0, TEST_DIR)
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from matching import (
    Area,
    Listing,
    RentalType,
    SortBy,
    UserPreferences,
    match_listings,
    passes_hard_filters,
    score_listing,
)
from load_mock_data import load_listings_from_csv


class TestMatchingAlgorithmWithMockData(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.listings = load_listings_from_csv()

    def test_csv_loading(self):
        """Verify that the CSV loaded the expected count and valid objects."""
        self.assertGreaterEqual(len(self.listings), 30)
        for listing in self.listings:
            self.assertIsInstance(listing, Listing)
            self.assertTrue(listing.listing_id.startswith("L"))

    def test_price_buckets(self):
        """Hard filter: price buckets (<1000, 1000-2000, 2000+)."""
        # Bucket 1: <1000
        prefs_under_1000 = UserPreferences(price_buckets=["<1000"])
        results = match_listings(self.listings, prefs_under_1000)
        self.assertTrue(len(results) > 0)
        for l, _ in results:
            self.assertIsNotNone(l.price_per_person)
            self.assertLess(l.price_per_person, 1000)

        # Bucket 2: 1000-2000
        prefs_mid = UserPreferences(price_buckets=["1000-2000"])
        results_mid = match_listings(self.listings, prefs_mid)
        self.assertTrue(len(results_mid) > 0)
        for l, _ in results_mid:
            self.assertTrue(1000 <= l.price_per_person <= 2000)

        # Bucket 3: 2000+
        prefs_high = UserPreferences(price_buckets=["2000+"])
        results_high = match_listings(self.listings, prefs_high)
        self.assertTrue(len(results_high) > 0)
        for l, _ in results_high:
            self.assertGreater(l.price_per_person, 2000)

        # Multi-bucket: <1000 and 2000+
        prefs_combo = UserPreferences(price_buckets=["<1000", "2000+"])
        results_combo = match_listings(self.listings, prefs_combo)
        for l, _ in results_combo:
            self.assertTrue(l.price_per_person < 1000 or l.price_per_person > 2000)

    def test_bedroom_filter_and_plus_threshold(self):
        """Hard filter: bedrooms (exact match for 1, 2, 3; 4 matches >= 4)."""
        # 1-bedroom
        prefs_1bed = UserPreferences(bedrooms=[1])
        results_1bed = match_listings(self.listings, prefs_1bed)
        self.assertTrue(len(results_1bed) > 0)
        for l, _ in results_1bed:
            self.assertEqual(l.bedrooms, 1)

        # 4+ bedrooms (using 4 as the plus_threshold)
        prefs_4plus = UserPreferences(bedrooms=[4])
        results_4plus = match_listings(self.listings, prefs_4plus)
        self.assertTrue(len(results_4plus) > 0)
        for l, _ in results_4plus:
            self.assertGreaterEqual(l.bedrooms, 4)
        bed_counts = {l.bedrooms for l, _ in results_4plus}
        self.assertTrue(bed_counts.issuperset({4, 5, 6}))

    def test_bathroom_filter_and_plus_threshold(self):
        """Hard filter: bathrooms (3 matches >= 3)."""
        prefs_3plus = UserPreferences(bathrooms=[3.0])
        results_3plus = match_listings(self.listings, prefs_3plus)
        self.assertTrue(len(results_3plus) > 0)
        for l, _ in results_3plus:
            self.assertGreaterEqual(l.bathrooms, 3.0)

    def test_lease_dates_filter(self):
        """Hard filter: lease start and end month filters."""
        # Aug start (8) and May end (5) (Academic year leases)
        prefs_academic = UserPreferences(lease_start_months=[8], lease_end_months=[5])
        results_academic = match_listings(self.listings, prefs_academic)
        self.assertTrue(len(results_academic) > 0)
        for l, _ in results_academic:
            self.assertEqual(l.lease_start.month, 8)
            self.assertEqual(l.lease_end.month, 5)

        # Jan start (1) (Spring sublets / leases)
        prefs_spring = UserPreferences(lease_start_months=[1])
        results_spring = match_listings(self.listings, prefs_spring)
        self.assertTrue(len(results_spring) > 0)
        for l, _ in results_spring:
            self.assertEqual(l.lease_start.month, 1)

        # "Other" excludes the standard start months
        prefs_other = UserPreferences(lease_start_months=[0])
        results_other = match_listings(self.listings, prefs_other)
        # June is outside August, January, and May.
        start_months = {l.lease_start.month for l, _ in results_other if l.lease_start}
        self.assertTrue(start_months)
        self.assertTrue(start_months.isdisjoint({8, 1, 5}))

    def test_area_filter(self):
        """Hard filter: areas filter (Collegetown, North Campus, etc.)."""
        for target_area in [Area.COLLEGETOWN, Area.NORTH_CAMPUS, Area.WEST_CAMPUS, Area.SOUTH_CAMPUS, Area.DOWNTOWN]:
            prefs = UserPreferences(preferred_areas=[target_area])
            results = match_listings(self.listings, prefs)
            self.assertTrue(len(results) > 0, f"No listings found for area {target_area}")
            for l, _ in results:
                self.assertEqual(l.area, target_area)

    def test_rental_type_filter(self):
        """Hard filter: Sublet vs Leased."""
        prefs_sublet = UserPreferences(rental_types=[RentalType.SUBLET])
        results_sublet = match_listings(self.listings, prefs_sublet)
        self.assertTrue(len(results_sublet) > 0)
        for l, _ in results_sublet:
            self.assertEqual(l.rental_type, RentalType.SUBLET)

        prefs_leased = UserPreferences(rental_types=[RentalType.LEASED])
        results_leased = match_listings(self.listings, prefs_leased)
        self.assertTrue(len(results_leased) > 0)
        for l, _ in results_leased:
            self.assertEqual(l.rental_type, RentalType.LEASED)

    def test_preference_scoring_range(self):
        """Preference scoring: scores are within [0, 100]."""
        prefs = UserPreferences(
            preferred_lease_lengths=["12"],
            want_washer_dryer=True,
            want_ac=True,
            want_heating=True,
            want_parking=True,
            want_furnished=True,
            want_gym=True,
            want_water_covered=True,
            want_electricity_covered=True,
            want_wifi_covered=True,
        )
        results = match_listings(self.listings, prefs)
        self.assertTrue(len(results) > 0)
        for _, score in results:
            self.assertGreaterEqual(score, 0.0)
            self.assertLessEqual(score, 100.0)

    def test_empty_preferences_scores_100(self):
        """When user selects no preferences, all passing listings score 100.0."""
        prefs = UserPreferences()
        results = match_listings(self.listings, prefs)
        for _, score in results:
            self.assertEqual(score, 100.0)

    def test_sorting_order(self):
        """Sorting: test SortBy.PRICE_LOW, PRICE_HIGH, RECENT."""
        # Price Low
        prefs_low = UserPreferences(sort_by=SortBy.PRICE_LOW)
        res_low = match_listings(self.listings, prefs_low)
        prices = [l.price_per_person for l, _ in res_low if l.price_per_person is not None]
        self.assertEqual(prices, sorted(prices))

        # Price High
        prefs_high = UserPreferences(sort_by=SortBy.PRICE_HIGH)
        res_high = match_listings(self.listings, prefs_high)
        prices_high = [l.price_per_person for l, _ in res_high if l.price_per_person is not None]
        self.assertEqual(prices_high, sorted(prices_high, reverse=True))

        # Recent
        prefs_recent = UserPreferences(sort_by=SortBy.RECENT)
        res_recent = match_listings(self.listings, prefs_recent)
        # Check that match scores are descending
        scores = [s for _, s in res_recent]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_incomplete_listings_handling(self):
        """Verify incomplete listings (missing price, dates, or area) are safely handled."""
        incomplete_l32 = next((l for l in self.listings if l.listing_id == "L032"), None)
        self.assertIsNotNone(incomplete_l32)
        # L032 is missing price: should fail when price filter is applied
        prefs_price = UserPreferences(price_buckets=["1000-2000"])
        self.assertFalse(passes_hard_filters(incomplete_l32, prefs_price))

        incomplete_l34 = next((l for l in self.listings if l.listing_id == "L034"), None)
        self.assertIsNotNone(incomplete_l34)
        # L034 is missing area: should fail when area filter is applied
        prefs_area = UserPreferences(preferred_areas=[Area.COLLEGETOWN])
        self.assertFalse(passes_hard_filters(incomplete_l34, prefs_area))


if __name__ == "__main__":
    unittest.main()

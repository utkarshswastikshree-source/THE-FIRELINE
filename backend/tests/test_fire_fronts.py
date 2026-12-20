import unittest

from app.models.environment import GridCell
from app.simulation.fire_fronts import derive_active_fire_fronts


class FireFrontDetectionTests(unittest.TestCase):
    def make_grid(self, burning_coordinates):
        return [
            GridCell(
                row=row,
                col=col,
                elevation_m=100,
                slope_degrees=2,
                vegetation_density=0.8,
                moisture=0.2,
                fire_state="burning" if (row, col) in burning_coordinates else "unburned",
                fire_intensity=0.8 if (row, col) in burning_coordinates else 0.0,
            )
            for row in range(64)
            for col in range(64)
        ]

    def test_detects_two_separate_initial_fire_fronts(self):
        grid = self.make_grid({(27, 21), (42, 34)})
        fronts = derive_active_fire_fronts(grid)

        self.assertEqual(len(fronts), 2)
        self.assertEqual([front["burning_cells"] for front in fronts], [1, 1])
        self.assertEqual({front["sector"] for front in fronts}, {"B2", "C3"})
        self.assertTrue(all(front["severity"] == "low" for front in fronts))

    def test_groups_diagonally_adjacent_burning_cells(self):
        grid = self.make_grid({(10, 10), (11, 11), (11, 10)})
        fronts = derive_active_fire_fronts(grid)

        self.assertEqual(len(fronts), 1)
        self.assertEqual(fronts[0]["burning_cells"], 3)
        self.assertEqual(fronts[0]["center_row"], 10.67)
        self.assertEqual(fronts[0]["center_col"], 10.33)

    def test_separate_clusters_have_distinct_deterministic_ids(self):
        grid = self.make_grid({(2, 2), (60, 60)})
        first = derive_active_fire_fronts(grid)
        second = derive_active_fire_fronts(grid)

        self.assertEqual([item["id"] for item in first], [item["id"] for item in second])
        self.assertNotEqual(first[0]["id"], first[1]["id"])

    def test_no_burning_cells_returns_no_active_fronts(self):
        self.assertEqual(derive_active_fire_fronts(self.make_grid(set())), [])


if __name__ == "__main__":
    unittest.main()

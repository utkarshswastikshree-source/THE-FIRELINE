from collections import deque
from math import ceil
from typing import Iterable


def derive_active_fire_fronts(grid: Iterable):
    """Return connected components of currently burning cells (8-neighbour adjacency).

    Front IDs are deterministic for a given grid snapshot. They are snapshot
    identifiers, not persistent incident identities across split/merge events.
    """
    burning = {
        (cell.row, cell.col): cell
        for cell in grid
        if cell.fire_state == "burning"
    }
    visited = set()
    components = []

    for origin in sorted(burning):
        if origin in visited:
            continue
        queue = deque([origin])
        visited.add(origin)
        cells = []
        while queue:
            row, col = queue.popleft()
            cells.append(burning[(row, col)])
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    neighbour = (row + dr, col + dc)
                    if neighbour in burning and neighbour not in visited:
                        visited.add(neighbour)
                        queue.append(neighbour)

        cells.sort(key=lambda cell: (cell.row, cell.col))
        count = len(cells)
        center_row = sum(cell.row for cell in cells) / count
        center_col = sum(cell.col for cell in cells) / count
        min_row = min(cell.row for cell in cells)
        max_row = max(cell.row for cell in cells)
        min_col = min(cell.col for cell in cells)
        max_col = max(cell.col for cell in cells)
        mean_intensity = sum(cell.fire_intensity for cell in cells) / count
        severity = (
            "critical" if count >= 20 else
            "high" if count >= 10 else
            "medium" if count >= 4 else "low"
        )
        sector_row = min(3, int(center_row) // 16)
        sector_col = min(3, int(center_col) // 16)
        sector = f"{'ABCD'[sector_row]}{sector_col + 1}"
        front_number = len(components) + 1

        components.append({
            "id": f"front-r{cells[0].row}-c{cells[0].col}",
            "name": f"Fire Front {front_number:02d}",
            "shortCode": f"FF-{front_number:02d}",
            "sector": sector,
            "center_row": round(center_row, 2),
            "center_col": round(center_col, 2),
            "min_row": min_row,
            "max_row": max_row,
            "min_col": min_col,
            "max_col": max_col,
            "burning_cells": count,
            "burning_area_ha": round(count, 2),
            "mean_intensity": round(mean_intensity, 3),
            "severity": severity,
            "trend": "active",
            "containment_pct": None,
            "burned_cells": None,
            "assigned_units": 0,
        })

    return components

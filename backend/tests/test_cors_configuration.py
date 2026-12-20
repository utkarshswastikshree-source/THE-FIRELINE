import unittest

from fastapi.middleware.cors import CORSMiddleware

from app.main import app


class CorsConfigurationTests(unittest.TestCase):
    def test_local_vite_origins_are_allowed(self):
        cors = next(
            (middleware for middleware in app.user_middleware
             if middleware.cls is CORSMiddleware),
            None,
        )
        self.assertIsNotNone(cors)
        self.assertIn("http://localhost:5173", cors.options["allow_origins"])
        self.assertIn("http://127.0.0.1:5173", cors.options["allow_origins"])


if __name__ == "__main__":
    unittest.main()

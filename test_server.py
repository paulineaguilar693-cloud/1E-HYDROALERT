<<<<<<< HEAD
import io
import json
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen as http_urlopen
from unittest.mock import patch

from server import HydroAlertHandler, weather_cache, weather_cache_lock


class HydroAlertServerTests(unittest.TestCase):
    def setUp(self):
        with weather_cache_lock:
            weather_cache.clear()

    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), HydroAlertHandler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = f"http://127.0.0.1:{cls.httpd.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join()

    def test_missing_api_key_returns_clear_error(self):
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": ""}):
            with self.assertRaises(HTTPError) as raised:
                http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6")

        self.assertEqual(raised.exception.code, 503)
        self.assertIn("not configured", raised.exception.read().decode("utf-8"))
        raised.exception.close()

    def test_rejects_out_of_range_coordinates_before_api_call(self):
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen") as upstream:
                with self.assertRaises(HTTPError) as raised:
                    http_urlopen(self.base_url + "/api/weather/current?latitude=91&longitude=120")

        self.assertEqual(raised.exception.code, 400)
        raised.exception.close()
        upstream.assert_not_called()

    def test_proxies_google_current_temperature_in_metric_units(self):
        payload = {
            "temperature": {"degrees": 26.7, "unit": "CELSIUS"},
            "feelsLikeTemperature": {"degrees": 28.1, "unit": "CELSIUS"},
        }
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen", return_value=io.BytesIO(json.dumps(payload).encode("utf-8"))) as upstream:
                with http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6") as response:
                    result = json.load(response)

        self.assertEqual(result, {"temperatureC": 26.7, "feelsLikeC": 28.1})
        request = upstream.call_args.args[0]
        params = parse_qs(urlsplit(request.full_url).query)
        self.assertEqual(params["unitsSystem"], ["METRIC"])
        self.assertEqual(params["location.latitude"], ["13.2"])
        self.assertEqual(params["location.longitude"], ["120.6"])
        self.assertEqual(params["key"], ["test-key"])

    def test_upstream_error_does_not_expose_api_key(self):
        upstream_error = HTTPError(
            "https://weather.googleapis.com/?key=test-key",
            403,
            "Forbidden",
            None,
            io.BytesIO(b"upstream details"),
        )
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen", side_effect=upstream_error):
                with self.assertRaises(HTTPError) as raised:
                    http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6")

        self.assertEqual(raised.exception.code, 502)
        body = raised.exception.read().decode("utf-8")
        self.assertNotIn("test-key", body)
        self.assertNotIn("upstream details", body)
        raised.exception.close()

    def test_reuses_google_response_for_ten_minutes(self):
        payload = {"temperature": {"degrees": 27, "unit": "CELSIUS"}}
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen", return_value=io.BytesIO(json.dumps(payload).encode("utf-8"))) as upstream:
                for _ in range(2):
                    with http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6") as response:
                        self.assertEqual(json.load(response)["temperatureC"], 27)

        upstream.assert_called_once()

    def test_static_page_is_served_but_server_source_is_not(self):
        with http_urlopen(self.base_url + "/") as response:
            self.assertEqual(response.status, 200)
            self.assertIn(b"Hydro-Alert", response.read())

        for path in ("/server.py", "/config.php", "/api/stations.php", "/database/schema.sql"):
            with self.subTest(path=path):
                with self.assertRaises(HTTPError) as raised:
                    http_urlopen(self.base_url + path)
                self.assertEqual(raised.exception.code, 404)
                raised.exception.close()


if __name__ == "__main__":
    unittest.main()
=======
import io
import json
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen as http_urlopen
from unittest.mock import patch

from server import HydroAlertHandler, weather_cache, weather_cache_lock


class HydroAlertServerTests(unittest.TestCase):
    def setUp(self):
        with weather_cache_lock:
            weather_cache.clear()

    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), HydroAlertHandler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = f"http://127.0.0.1:{cls.httpd.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join()

    def test_missing_api_key_returns_clear_error(self):
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": ""}):
            with self.assertRaises(HTTPError) as raised:
                http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6")

        self.assertEqual(raised.exception.code, 503)
        self.assertIn("not configured", raised.exception.read().decode("utf-8"))
        raised.exception.close()

    def test_rejects_out_of_range_coordinates_before_api_call(self):
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen") as upstream:
                with self.assertRaises(HTTPError) as raised:
                    http_urlopen(self.base_url + "/api/weather/current?latitude=91&longitude=120")

        self.assertEqual(raised.exception.code, 400)
        raised.exception.close()
        upstream.assert_not_called()

    def test_proxies_google_current_temperature_in_metric_units(self):
        payload = {
            "temperature": {"degrees": 26.7, "unit": "CELSIUS"},
            "feelsLikeTemperature": {"degrees": 28.1, "unit": "CELSIUS"},
        }
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen", return_value=io.BytesIO(json.dumps(payload).encode("utf-8"))) as upstream:
                with http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6") as response:
                    result = json.load(response)

        self.assertEqual(result, {"temperatureC": 26.7, "feelsLikeC": 28.1})
        request = upstream.call_args.args[0]
        params = parse_qs(urlsplit(request.full_url).query)
        self.assertEqual(params["unitsSystem"], ["METRIC"])
        self.assertEqual(params["location.latitude"], ["13.2"])
        self.assertEqual(params["location.longitude"], ["120.6"])
        self.assertEqual(params["key"], ["test-key"])

    def test_upstream_error_does_not_expose_api_key(self):
        upstream_error = HTTPError(
            "https://weather.googleapis.com/?key=test-key",
            403,
            "Forbidden",
            None,
            io.BytesIO(b"upstream details"),
        )
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen", side_effect=upstream_error):
                with self.assertRaises(HTTPError) as raised:
                    http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6")

        self.assertEqual(raised.exception.code, 502)
        body = raised.exception.read().decode("utf-8")
        self.assertNotIn("test-key", body)
        self.assertNotIn("upstream details", body)
        raised.exception.close()

    def test_reuses_google_response_for_ten_minutes(self):
        payload = {"temperature": {"degrees": 27, "unit": "CELSIUS"}}
        with patch.dict(os.environ, {"GOOGLE_WEATHER_API_KEY": "test-key"}):
            with patch("server.urlopen", return_value=io.BytesIO(json.dumps(payload).encode("utf-8"))) as upstream:
                for _ in range(2):
                    with http_urlopen(self.base_url + "/api/weather/current?latitude=13.2&longitude=120.6") as response:
                        self.assertEqual(json.load(response)["temperatureC"], 27)

        upstream.assert_called_once()

    def test_static_page_is_served_but_server_source_is_not(self):
        with http_urlopen(self.base_url + "/") as response:
            self.assertEqual(response.status, 200)
            self.assertIn(b"Hydro-Alert", response.read())

        for path in ("/server.py", "/config.php", "/api/stations.php", "/database/schema.sql"):
            with self.subTest(path=path):
                with self.assertRaises(HTTPError) as raised:
                    http_urlopen(self.base_url + path)
                self.assertEqual(raised.exception.code, 404)
                raised.exception.close()


if __name__ == "__main__":
    unittest.main()
>>>>>>> 57b844be6da4e12c941b4e0bc9c91c6c48d4bc56

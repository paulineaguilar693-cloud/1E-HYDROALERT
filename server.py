<<<<<<< HEAD
import json
import math
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from time import monotonic
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
GOOGLE_WEATHER_URL = "https://weather.googleapis.com/v1/currentConditions:lookup"
WEATHER_CACHE_SECONDS = 10 * 60
weather_cache = {}
weather_cache_lock = Lock()


class HydroAlertHandler(BaseHTTPRequestHandler):
    server_version = "HydroAlert/2.0"

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/api/weather/current":
            self.handle_current_weather(parse_qs(request.query))
            return

        self.serve_static(request.path)

    def handle_current_weather(self, query):
        try:
            latitude = float(query.get("latitude", [""])[0])
            longitude = float(query.get("longitude", [""])[0])
        except ValueError:
            self.send_json(400, {"error": "Valid latitude and longitude are required."})
            return

        if (not math.isfinite(latitude) or not -90 <= latitude <= 90
                or not math.isfinite(longitude) or not -180 <= longitude <= 180):
            self.send_json(400, {"error": "Latitude or longitude is out of range."})
            return

        api_key = os.environ.get("GOOGLE_WEATHER_API_KEY", "").strip()
        if not api_key:
            self.send_json(503, {
                "error": "Google Weather API key is not configured on the server. "
                         "Set GOOGLE_WEATHER_API_KEY and restart the app."
            })
            return

        cache_key = (round(latitude, 5), round(longitude, 5))
        with weather_cache_lock:
            cached = weather_cache.get(cache_key)
            if cached and cached[0] > monotonic():
                self.send_json(200, cached[1])
                return

        params = urlencode({
            "key": api_key,
            "location.latitude": latitude,
            "location.longitude": longitude,
            "unitsSystem": "METRIC",
        })
        request = Request(
            f"{GOOGLE_WEATHER_URL}?{params}",
            headers={"Accept": "application/json"},
        )

        try:
            with urlopen(request, timeout=10) as response:
                data = json.load(response)
        except HTTPError as error:
            error.close()
            self.send_json(502, {
                "error": f"Google Weather API returned HTTP {error.code}. "
                         "Check API access, key restrictions, and billing."
            })
            return
        except (URLError, TimeoutError, OSError):
            self.send_json(502, {"error": "Could not reach the Google Weather API."})
            return
        except (json.JSONDecodeError, UnicodeDecodeError):
            self.send_json(502, {"error": "Google Weather API returned an invalid response."})
            return

        if not isinstance(data, dict):
            self.send_json(502, {"error": "Google Weather API returned an invalid response."})
            return

        temperature_data = data.get("temperature")
        feels_like_data = data.get("feelsLikeTemperature")
        if not isinstance(temperature_data, dict):
            self.send_json(502, {"error": "Google Weather API did not return a valid Celsius temperature."})
            return

        temperature = temperature_data.get("degrees")
        feels_like = feels_like_data.get("degrees") if isinstance(feels_like_data, dict) else None
        unit = temperature_data.get("unit")
        if (unit != "CELSIUS" or isinstance(temperature, bool)
                or not isinstance(temperature, (int, float))
                or not math.isfinite(temperature)):
            self.send_json(502, {"error": "Google Weather API did not return a valid Celsius temperature."})
            return

        if (isinstance(feels_like, bool) or not isinstance(feels_like, (int, float))
                or not math.isfinite(feels_like)):
            feels_like = None

        result = {
            "temperatureC": temperature,
            "feelsLikeC": feels_like,
        }
        with weather_cache_lock:
            weather_cache[cache_key] = (monotonic() + WEATHER_CACHE_SECONDS, result)
            expired = [key for key, value in weather_cache.items() if value[0] <= monotonic()]
            for key in expired:
                del weather_cache[key]
        self.send_json(200, result)

    def serve_static(self, url_path):
        path = "/" if url_path == "" else url_path
        if path == "/":
            path = "/index.html"

        file_path = (ROOT / path.lstrip("/")).resolve()
        try:
            relative_path = file_path.relative_to(ROOT)
        except ValueError:
            self.send_error(404)
            return

        if (not file_path.is_file()
                or any(part.startswith(".") for part in relative_path.parts)
                or file_path.suffix.lower() in {".py", ".md", ".php", ".sql"}):
            self.send_error(404)
            return

        content_type, _ = mimetypes.guess_type(str(file_path))
        content_type = content_type or "application/octet-stream"
        body = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))


def main():
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer((host, port), HydroAlertHandler)
    print(f"Hydro-Alert running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Hydro-Alert.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
=======
import json
import math
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from time import monotonic
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
GOOGLE_WEATHER_URL = "https://weather.googleapis.com/v1/currentConditions:lookup"
WEATHER_CACHE_SECONDS = 10 * 60
weather_cache = {}
weather_cache_lock = Lock()


class HydroAlertHandler(BaseHTTPRequestHandler):
    server_version = "HydroAlert/2.0"

    def do_GET(self):
        request = urlsplit(self.path)
        if request.path == "/api/weather/current":
            self.handle_current_weather(parse_qs(request.query))
            return

        self.serve_static(request.path)

    def handle_current_weather(self, query):
        try:
            latitude = float(query.get("latitude", [""])[0])
            longitude = float(query.get("longitude", [""])[0])
        except ValueError:
            self.send_json(400, {"error": "Valid latitude and longitude are required."})
            return

        if (not math.isfinite(latitude) or not -90 <= latitude <= 90
                or not math.isfinite(longitude) or not -180 <= longitude <= 180):
            self.send_json(400, {"error": "Latitude or longitude is out of range."})
            return

        api_key = os.environ.get("GOOGLE_WEATHER_API_KEY", "").strip()
        if not api_key:
            self.send_json(503, {
                "error": "Google Weather API key is not configured on the server. "
                         "Set GOOGLE_WEATHER_API_KEY and restart the app."
            })
            return

        cache_key = (round(latitude, 5), round(longitude, 5))
        with weather_cache_lock:
            cached = weather_cache.get(cache_key)
            if cached and cached[0] > monotonic():
                self.send_json(200, cached[1])
                return

        params = urlencode({
            "key": api_key,
            "location.latitude": latitude,
            "location.longitude": longitude,
            "unitsSystem": "METRIC",
        })
        request = Request(
            f"{GOOGLE_WEATHER_URL}?{params}",
            headers={"Accept": "application/json"},
        )

        try:
            with urlopen(request, timeout=10) as response:
                data = json.load(response)
        except HTTPError as error:
            error.close()
            self.send_json(502, {
                "error": f"Google Weather API returned HTTP {error.code}. "
                         "Check API access, key restrictions, and billing."
            })
            return
        except (URLError, TimeoutError, OSError):
            self.send_json(502, {"error": "Could not reach the Google Weather API."})
            return
        except (json.JSONDecodeError, UnicodeDecodeError):
            self.send_json(502, {"error": "Google Weather API returned an invalid response."})
            return

        if not isinstance(data, dict):
            self.send_json(502, {"error": "Google Weather API returned an invalid response."})
            return

        temperature_data = data.get("temperature")
        feels_like_data = data.get("feelsLikeTemperature")
        if not isinstance(temperature_data, dict):
            self.send_json(502, {"error": "Google Weather API did not return a valid Celsius temperature."})
            return

        temperature = temperature_data.get("degrees")
        feels_like = feels_like_data.get("degrees") if isinstance(feels_like_data, dict) else None
        unit = temperature_data.get("unit")
        if (unit != "CELSIUS" or isinstance(temperature, bool)
                or not isinstance(temperature, (int, float))
                or not math.isfinite(temperature)):
            self.send_json(502, {"error": "Google Weather API did not return a valid Celsius temperature."})
            return

        if (isinstance(feels_like, bool) or not isinstance(feels_like, (int, float))
                or not math.isfinite(feels_like)):
            feels_like = None

        result = {
            "temperatureC": temperature,
            "feelsLikeC": feels_like,
        }
        with weather_cache_lock:
            weather_cache[cache_key] = (monotonic() + WEATHER_CACHE_SECONDS, result)
            expired = [key for key, value in weather_cache.items() if value[0] <= monotonic()]
            for key in expired:
                del weather_cache[key]
        self.send_json(200, result)

    def serve_static(self, url_path):
        path = "/" if url_path == "" else url_path
        if path == "/":
            path = "/index.html"

        file_path = (ROOT / path.lstrip("/")).resolve()
        try:
            relative_path = file_path.relative_to(ROOT)
        except ValueError:
            self.send_error(404)
            return

        if (not file_path.is_file()
                or any(part.startswith(".") for part in relative_path.parts)
                or file_path.suffix.lower() in {".py", ".md", ".php", ".sql"}):
            self.send_error(404)
            return

        content_type, _ = mimetypes.guess_type(str(file_path))
        content_type = content_type or "application/octet-stream"
        body = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))


def main():
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer((host, port), HydroAlertHandler)
    print(f"Hydro-Alert running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Hydro-Alert.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
>>>>>>> 57b844be6da4e12c941b4e0bc9c91c6c48d4bc56

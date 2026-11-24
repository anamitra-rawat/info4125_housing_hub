import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from matching import Area, RentalType, SortBy, UserPreferences, load_listings_from_json, match_listings


def get_matches(data):
    if not isinstance(data, dict):
        raise ValueError('Expected a preferences object')
    allowed = {'price_buckets', 'bedrooms', 'bathrooms', 'lease_start_months', 'lease_end_months', 'preferred_areas',
               'rental_types', 'group_size', 'sort_by',
               'want_washer_dryer', 'want_ac', 'want_heating', 'want_parking', 'want_furnished', 'want_gym',
               'want_water_covered', 'want_electricity_covered', 'want_wifi_covered'}
    if data.keys() - allowed:
        raise ValueError('Unknown preference')
    choices = {'price_buckets': ['<1000', '1000-2000', '2000+'], 'bedrooms': [0, 1, 2, 3, 4],
               'bathrooms': [1, 2, 3], 'lease_start_months': [0, 1, 5, 8], 'lease_end_months': [0, 5, 8, 12],
               'preferred_areas': [area.value for area in Area],
               'rental_types': ['Leased', 'Sublet']}
    for key, options in choices.items():
        values = data.get(key, [])
        if not isinstance(values, list) or any(value not in options for value in values):
            raise ValueError(f'Invalid {key}')
    for key, value in data.items():
        if key.startswith('want_') and not isinstance(value, bool):
            raise ValueError(f'Invalid {key}')
    group_size = data.get('group_size')
    if group_size is not None and (type(group_size) is not int or not 1 <= group_size <= 19):
        raise ValueError('Group size must be between 1 and 19')
    values = data.copy()
    values['sort_by'] = SortBy(data.get('sort_by', 'recent'))
    values['preferred_areas'] = [Area(value) for value in data.get('preferred_areas', [])]
    values['rental_types'] = [RentalType(value) for value in data.get('rental_types', [])]
    prefs = UserPreferences(**values)
    return [{'id': listing.listing_id, 'score': score}
            for listing, score in match_listings(load_listings_from_json(), prefs)]


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, data):
        body = json.dumps(data).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != '/api/matches':
            self.respond(404, {'error': 'Not found'})
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 10000:
                raise ValueError('Invalid request size')
            data = json.loads(self.rfile.read(length))
            results = get_matches(data)
        except (ValueError, TypeError) as error:
            self.respond(400, {'error': str(error)})
            return
        except OSError:
            self.respond(500, {'error': 'Listing data unavailable. Run python3 preprocess.py.'})
            return
        self.respond(200, {'matches': results})


if __name__ == '__main__':
    print('Matching API running at http://127.0.0.1:8000', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8000), Handler).serve_forever()

#!/usr/bin/env python3
"""Build a real TMDB catalog. No synthetic titles or poster assets are generated."""
import json, os, time
from datetime import datetime, timezone
from pathlib import Path
import requests

API_KEY = os.environ.get("TMDB_API_KEY")
BASE = "https://api.themoviedb.org/3"
IMAGE = "https://image.tmdb.org/t/p/"
REGIONS = ("IN", "US")
START_YEAR, END_YEAR = 2020, 2027
PAGES_PER_YEAR = int(os.environ.get("TMDB_PAGES_PER_YEAR", "2"))
SESSION = requests.Session()
SESSION.params = {"api_key": API_KEY, "language": "en-US"}

def get(path, **params):
    response = SESSION.get(BASE + path, params=params, timeout=30)
    response.raise_for_status()
    time.sleep(0.12)
    return response.json()

def discover(media, year, page):
    date_field = "primary_release_date" if media == "movie" else "first_air_date"
    return get(f"/discover/{media}", page=page, sort_by="popularity.desc",
               **{f"{date_field}.gte": f"{year}-01-01", f"{date_field}.lte": f"{year}-12-31"},
               include_adult="false", include_video="false")["results"]

def normalize(item, media, now_playing_ids=None):
    tid = item["id"]
    detail = get(f"/{media}/{tid}", append_to_response="external_ids,videos,watch/providers")
    date = detail.get("release_date") or detail.get("first_air_date") or ""
    year = int(date[:4]) if len(date) >= 4 and date[:4].isdigit() else None
    providers = {}
    provider_data = detail.get("watch/providers", {}).get("results", {})
    for region in REGIONS:
        row = provider_data.get(region, {})
        for kind in ("flatrate", "rent", "buy", "ads", "free"):
            for p in row.get(kind, []):
                name = p.get("provider_name")
                if name:
                    providers.setdefault(name, {"name": name, "logo_path": (IMAGE+"w92"+p["logo_path"]) if p.get("logo_path") else None, "regions": [], "types": []})
                    if region not in providers[name]["regions"]: providers[name]["regions"].append(region)
                    if kind not in providers[name]["types"]: providers[name]["types"].append(kind)
    videos = detail.get("videos", {}).get("results", [])
    trailer = next((v for v in videos if v.get("site") == "YouTube" and v.get("type") == "Trailer" and v.get("official")), None)
    if not trailer: trailer = next((v for v in videos if v.get("site") == "YouTube" and v.get("type") == "Trailer"), None)
    status = "Upcoming" if date and date > datetime.now(timezone.utc).date().isoformat() else "Released"
    if media == "movie" and detail.get("status") == "Released" and detail.get("release_date"):
        status = "Now Playing" if detail.get("now_playing") else "Released"
    if providers and status != "Upcoming": status = "Streaming"
    genres = [g["name"] for g in detail.get("genres", [])]
    poster = detail.get("poster_path")
    backdrop = detail.get("backdrop_path")
    return {
      "id": tid, "imdb_id": detail.get("external_ids", {}).get("imdb_id"),
      "media_type": media, "title": detail.get("title") or detail.get("name"),
      "original_language": detail.get("original_language"), "release_date": date, "year": year,
      "runtime": detail.get("runtime") or (detail.get("episode_run_time") or [None])[0],
      "overview": detail.get("overview") or "", "genres": genres,
      "vote_average": detail.get("vote_average", 0), "vote_count": detail.get("vote_count", 0),
      "popularity": detail.get("popularity", 0),
      "poster_path": IMAGE+"w500"+poster if poster else None,
      "backdrop_path": IMAGE+"w1280"+backdrop if backdrop else None,
      "providers": list(providers.values()), "trailer_key": trailer.get("key") if trailer else None,
      "status": status
    }

def main():
    if not API_KEY: raise SystemExit("TMDB_API_KEY is required in the environment.")
    found = {}
    # Include year-based catalog and future dates, separately for movies and TV.
    for media in ("movie", "tv"):
        for year in range(START_YEAR, END_YEAR + 1):
            for page in range(1, PAGES_PER_YEAR + 1):
                try:
                    for item in discover(media, year, page):
                        found[(media, item["id"])] = item
                except requests.RequestException as exc:
                    print(f"Discover warning {media} {year} page {page}: {exc}")
        # Supplement upcoming releases to catch items beyond the year buckets.
        for page in range(1, 4):
            try:
                date_field = "primary_release_date" if media == "movie" else "first_air_date"
                today = datetime.now(timezone.utc).date().isoformat()
                for item in get(f"/discover/{media}", page=page, sort_by=date_field+".asc",
                                **{f"{date_field}.gte": today, f"{date_field}.lte": "2028-12-31"})["results"]:
                    found[(media, item["id"])] = item
            except requests.RequestException as exc:
                print(f"Upcoming warning {media} page {page}: {exc}")
    output = []
    for index, ((media, _), item) in enumerate(found.items(), 1):
        try:
            output.append(normalize(item, media, now_playing_ids))
        except requests.RequestException as exc:
            print(f"Detail warning {media}/{item['id']}: {exc}")
        if index % 25 == 0: print(f"Enriched {index}/{len(found)}")
    output.sort(key=lambda x: (x.get("popularity") or 0), reverse=True)
    payload = {"updated_at": datetime.now(timezone.utc).isoformat(),
               "tmdb_attribution": "This product uses the TMDB API but is not endorsed or certified by TMDB.",
               "results": output}
    target = Path("public/data/releases.json")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(output)} real TMDB titles to {target}")

if __name__ == "__main__": main()

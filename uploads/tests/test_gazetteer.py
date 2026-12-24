from backend.gazetteer import countries, lookup, search


def test_world_places():
    assert len(countries()) >= 240
    for country, city in [("Japan", "Tokyo"), ("Kenya", "Nairobi"), ("France", "Paris"),
                          ("Australia", "Sydney"), ("Brazil", "Sao Paulo"), ("Canada", "Ottawa")]:
        result = lookup(country, "", "", city)
        assert result["status"] == "matched", (city, result)
        assert result["match"]["precision"] == "city"


def test_district_and_missing():
    pin = lookup("India", "Bihar", "Samastipur District", "Korbaddha")["match"]
    assert pin["precision"] == "district" and 25 < pin["latitude"] < 26
    assert lookup("IN", "Bihar", "", "Samastipur")["match"]["precision"] == "city"
    assert lookup("United States", "", "", "Springfield")["status"] == "ambiguous"
    assert lookup("Canada", "", "", "Unlisted Hamlet 5378")["status"] == "missing"
    assert lookup("Unknown country", "", "", "Tokyo")["status"] == "country"
    assert search("IN", "Kolk")[0]["country"] == "India"

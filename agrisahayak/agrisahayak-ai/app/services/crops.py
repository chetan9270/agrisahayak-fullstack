import re

ALIASES = {
    "tomato": ["tomato", "tomatoes", "टमाटर", "टोमॅटो", "टोमॅटा"],
    "onion": ["onion", "onions", "प्याज", "कांदा", "कांद्या"],
    "potato": ["potato", "potatoes", "आलू", "बटाटा", "बटाट्या"],
    "rice": ["rice", "paddy", "धान", "भात", "तांदूळ"],
    "wheat": ["wheat", "गेहूं", "गेहूँ", "गहू", "गव्हा"],
    "cotton": ["cotton", "कपास", "कापूस", "कापसा"],
    "sugarcane": ["sugarcane", "गन्ना", "गन्ने", "ऊस", "उसा"],
    "soybean": ["soybean", "soyabean", "सोयाबीन"],
    "maize": ["maize", "corn", "मक्का", "मक्के", "मका", "मक्या"],
    "grape": ["grape", "grapes", "अंगूर", "द्राक्ष"],
    "pomegranate": ["pomegranate", "अनार", "डाळिंब"],
    "chilli": ["chilli", "chili", "chillies", "मिर्च", "मिरची"],
    "brinjal": ["brinjal", "eggplant", "बैंगन", "वांगी", "वांग्या"],
}


def _pattern(word: str) -> str:
    if word.isascii():
        return rf"\b{re.escape(word)}\b"
    # Hindi/Marathi words take suffixes, so only the start is bounded.
    return rf"(?<![\u0900-\u097F]){re.escape(word)}(?!\u094D)"


def mentions(text: str, crop: str) -> bool:
    words = ALIASES.get(crop, [crop])
    return any(re.search(_pattern(w), text, re.I) for w in words)


def canonical(name: str) -> str:
    cleaned = name.strip().casefold()
    return next((key for key in ALIASES if mentions(cleaned, key)), cleaned)


def crops_in(text: str) -> list[str]:
    return [crop for crop in ALIASES if mentions(text, crop)]

"""Rejects answers containing dose-like quantities that are not in the retrieved text."""
import re

DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
UNITS = {
    "kg": r"kg|kgs|kilograms?|किलोग्रॅम|किलोग्राम|किलो",
    "g": r"g|gm|gms|grams?|ग्रॅम|ग्राम",
    "ml": r"ml|millilit(?:er|re)s?|मिलीलीटर|मिलीलिटर|मिली",
    "l": r"l|lit(?:er|re)s?|लीटर|लिटर",
    "quintal": r"q|quintals?|क्विंटल",
    "tonne": r"t|tonn?es?|टन",
    "%": r"%|percent|प्रतिशत|टक्के",
    "ppm": r"ppm",
    "bag": r"bags?|बोरी|गोणी",
}
NUMBER = r"\d+(?:\.\d+)?"
QUANTITY = re.compile(
    rf"({NUMBER})(?:\s*(?:-|–|to|से|ते)\s*({NUMBER}))?\s*(?:"
    + "|".join(f"(?P<u{i}>{p})" for i, p in enumerate(UNITS.values()))
    + r")(?![A-Za-z\u0900-\u097F])",
    re.I,
)


def quantities(text: str) -> set[tuple[float, str]]:
    text = re.sub(r"(?<=\d),(?=\d)", "", text.translate(DIGITS))
    names, found = list(UNITS), set()
    for match in QUANTITY.finditer(text):
        unit = next(names[i] for i in range(len(names)) if match.group(f"u{i}"))
        found.update((float(n), unit) for n in match.group(1, 2) if n)
    return found


def has_unverified_quantity(answer: str, sources: list[str]) -> bool:
    return bool(quantities(answer) - quantities("\n".join(sources)))

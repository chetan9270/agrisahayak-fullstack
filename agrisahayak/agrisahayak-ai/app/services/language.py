import re

MARATHI = re.compile(r"ळ|(?<![\u0900-\u097F])(आहे|आहेत|आणि|काय|कसे|कसा|कशी|किती|माझ्या|माझा|मला|पाहिजे|द्यावे|करावे|नाही)(?![\u0900-\u097F])"
                     r"|(च्या|साठी|मध्ये)(?![\u0900-\u097F])")


def detect_language(text: str) -> str:
    devanagari = len(re.findall(r"[\u0900-\u097F]", text))
    latin = len(re.findall(r"[A-Za-z]", text))
    if devanagari <= latin:
        return "English"
    return "Marathi" if MARATHI.search(text) else "Hindi"


HINDI = re.compile(r"(?<![\u0900-\u097F])(है|हैं|और|नहीं|में|को|की)(?![\u0900-\u097F])")


def matches_language(text: str, language: str) -> bool:
    """Rejects clear mismatches only; short Hindi and Marathi text can look alike."""
    detected = detect_language(text)
    if language == "English" or detected == "English":
        return detected == language
    if language == "Marathi":
        return bool(MARATHI.search(text)) or not HINDI.search(text)
    return detected == "Hindi"


INSUFFICIENT = {
    "English": "The available documents do not contain enough information to answer this reliably. "
               "Please share your crop, growth stage, soil type and recent weather, or contact your local Krishi Vigyan Kendra.",
    "Hindi": "उपलब्ध दस्तावेज़ों में इस प्रश्न का भरोसेमंद उत्तर देने के लिए पर्याप्त जानकारी नहीं है। "
             "कृपया फसल, वृद्धि अवस्था, मिट्टी का प्रकार और हाल का मौसम बताएँ, या अपने नज़दीकी कृषि विज्ञान केंद्र से संपर्क करें।",
    "Marathi": "उपलब्ध कागदपत्रांमध्ये या प्रश्नाचे विश्वासार्ह उत्तर देण्यासाठी पुरेशी माहिती नाही. "
               "कृपया पीक, वाढीची अवस्था, मातीचा प्रकार आणि अलीकडील हवामान सांगा, किंवा जवळच्या कृषी विज्ञान केंद्राशी संपर्क साधा.",
}

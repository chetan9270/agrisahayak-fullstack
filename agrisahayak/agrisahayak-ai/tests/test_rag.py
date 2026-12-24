import pytest
from reportlab.pdfgen import canvas

from app.rag.pdf_loader import load_pdf
from app.services.guard import has_unverified_quantity
from app.services.language import detect_language
from tests.conftest import FARM


def test_chat_contract(client):
    response = client.post("/chat", json={"question": "How often should I water tomato plants?"})
    assert response.status_code == 200
    assert set(response.json()) == {"answer"}


@pytest.mark.parametrize("query", ["water tomato", "टमाटर को पानी कब दें", "टोमॅटोला पाणी कधी द्यावे"])
def test_retrieval_filters_to_the_crop(services, query):
    hits = services.advisor.retrieve(query, ["tomato"])
    assert [d.metadata["filename"] for d, _ in hits] == ["tomato.pdf"]


def test_advisory_returns_retrieved_sources(client):
    body = client.post("/advisory", json=FARM).json()
    assert body["evidenceStatus"] == "sufficient"
    assert body["sources"][0]["filename"] == "tomato.pdf" and body["sources"][0]["page"] == 1
    assert "soilType" in body["missingContext"]


def test_missing_evidence(client):
    body = client.post("/advisory", json=FARM | {"crop": "Mango"}).json()
    assert body["evidenceStatus"] == "insufficient"
    assert body["reason"] == "no_relevant_passages" and body["sources"] == []


@pytest.mark.parametrize("reply,language,reason", [
    ("INSUFFICIENT_EVIDENCE", "English", "model_reported_insufficient"),
    ("Apply 50 kg of urea [S1].", "English", "unverified_quantity"),
    ("५० किलो युरिया द्या.", "Marathi", "unverified_quantity"),
    ("Water it daily.", "Marathi", "wrong_language"),
])
def test_unsafe_answers_are_replaced(client, llm, reply, language, reason):
    llm.reply = reply
    body = client.post("/advisory", json=FARM | {"language": language}).json()
    assert body["reason"] == reason


def test_quantity_guard():
    assert not has_unverified_quantity("२०-२५ किलो", ["Use 20 to 25 kg per acre."])
    assert has_unverified_quantity("Spray 2 ml per litre", ["Spray neem oil."])


def test_language_detection():
    assert detect_language("टोमॅटोला किती पाणी द्यावे?") == "Marathi"
    assert detect_language("टमाटर को कितना पानी दें?") == "Hindi"


def test_image_only_pdf_is_reported(tmp_path):
    path = tmp_path / "web.pdf"
    pdf = canvas.Canvas(str(path))
    for number in range(1, 4):
        pdf.drawString(40, 800, "Krishi Portal - https://example.org")
        pdf.drawString(40, 30, f"Page {number} of 3")
        pdf.showPage()
    pdf.save()
    documents, report = load_pdf(path)
    assert documents == [] and report.unreadable_pages == [1, 2, 3]
    assert "No usable text" in report.error


def test_readable_pdf_keeps_page_numbers(tmp_path):
    path = tmp_path / "guide.pdf"
    pdf = canvas.Canvas(str(path))
    pdf.showPage()
    pdf.drawString(40, 800, "Tomato plants need steady moisture during flowering and fruit set;")
    pdf.drawString(40, 780, "avoid waterlogging and check the soil before every irrigation round.")
    pdf.save()
    documents, report = load_pdf(path)
    assert documents[0].metadata["page"] == 2 and report.unreadable_pages == [1]

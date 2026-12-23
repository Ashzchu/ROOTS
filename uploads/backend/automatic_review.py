"""Deterministic publication checks. These do not verify historical claims."""
import re
from urllib.parse import urlsplit

from . import categorise


def review_reason(contribution, corpus, basis):
    c = contribution
    if c.sensitive or c.visibility != "public" or not c.consent:
        return "This account needs public sharing consent and must exclude sensitive material."
    if not c.author_id:
        return "Submit this account from a signed-in contributor profile."
    text = f"{c.title} {c.text}"
    if re.search(r"\b(?:test submission|placeholder|lorem ipsum|qa test)\b|^\s*\[test\b",
                 text, re.IGNORECASE):
        return "Replace test or placeholder text with the cultural account."
    if re.search(r"[\w.+-]+@[\w.-]+\.\w{2,}|(?:\+?\d[\d ().-]{7,}\d)", text):
        return "Remove contact details from public text. Keep names and credit in the attribution fields."
    if re.search(r"\b(?:kill all|rape threat|publish their address|child pornography)\b", text, re.I):
        return "Remove threats, requests to expose private details, or exploitative material."
    if len(re.findall(r"[^\W\d_]+", c.text, re.UNICODE)) < 10:
        return "Describe the account in more detail, including what happens and why it matters."
    if c.category == categorise.UNCATEGORISED:
        return "Choose the cultural category that best fits your account."
    source = c.source_label or ""
    provenance = re.sub(r"https?://\S+", "", source).strip()
    if len(provenance) < 24 or len(re.findall(r"[^\W\d_]+", provenance)) < 4:
        return ("Explain who shared the account or where you found it, "
                "and where or when you heard, witnessed or read it.")
    first_or_family = (basis, c.source_type) in {
        ("witnessed", "observation"), ("generational", "oral"),
        (None, "observation"),
    }
    if not first_or_family:
        url = c.evidence_url
        try:
            parsed = urlsplit(url or "")
            valid = parsed.scheme == "https" and parsed.hostname and "." in parsed.hostname and not parsed.username
        except ValueError:
            valid = False
        if not valid:
            return "Add an HTTPS reference alongside your source explanation."
    if any(categorise.similarity(c.text, account["text"]) >= 0.88 or
           (c.title.casefold() == account["title"].casefold() and
            categorise.similarity(c.text, account["text"]) >= 0.7)
           for account in corpus):
        return "A very similar account is already in Inventory. Explain what your version adds."
    return None

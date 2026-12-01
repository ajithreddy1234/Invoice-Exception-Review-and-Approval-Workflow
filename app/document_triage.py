"""Conservative text screening for documents with no invoice information."""
import re

from .extraction import CandidateField, DocumentText, InvoiceCandidate


_INVOICE_SIGNAL = re.compile(
    r"\b(?:invoice|invoicing|receipt|subtotal|payable|vat|gst|total|tax"
    r"|quantity|qty|price|currency)\b"
    r"|\b(?:bill\s*(?:to|number|no\.?|#)|amount\s+due|balance\s+due"
    r"|grand\s+total|unit\s+price|purchase\s+order)\b",
    re.IGNORECASE,
)
_RESUME_SECTION = re.compile(
    r"^\s*(?:education|work experience|professional experience|employment history"
    r"|technical skills|skills|projects|certifications|curriculum vitae|résumé|resume)"
    r"\s*:?[ \t]*$",
    re.IGNORECASE | re.MULTILINE,
)
_INVOICE_FIELD = re.compile(
    r"\b(?:invoice\s*(?:number|no\.?|#|id|reference|ref\.?)"
    r"|total\s+(?:payable|due)|amount\s+due|balance\s+due|grand\s+total"
    r"|subtotal|unit\s+price|bill\s+to)\b",
    re.IGNORECASE,
)


def non_invoice_reason(document: DocumentText) -> str | None:
    text = "\n".join(page.text for page in document.pages)
    if not _INVOICE_SIGNAL.search(text):
        return "NO_INVOICE_INFORMATION"
    # A CV may mention invoicing as a job responsibility. Only short-circuit it
    # when several CV sections exist and no invoice field labels are present.
    if len(set(match.group(0).strip().casefold() for match in
               _RESUME_SECTION.finditer(text))) >= 2 and not _INVOICE_FIELD.search(text):
        return "NO_INVOICE_INFORMATION"
    return None


def missing_invoice_candidate() -> InvoiceCandidate:
    fields = {
        name: CandidateField(value=None, source=None)
        for name in (
            "vendor_name", "invoice_number", "invoice_date", "po_reference",
            "currency", "subtotal_net", "tax_amount", "total_gross",
        )
    }
    return InvoiceCandidate(
        **fields,
        tax_presentation="unclear",
        line_items=[],
        uncertainties=["No usable invoice information was found in the document text."],
    )

"""Report PDFs must survive a server restart: hosts like Render wipe the local disk, which
used to make every older report's download fail with a 500."""
import uuid
from pathlib import Path

from app.core.config import settings
from app.models.report import Report
from tests.conftest import TestingSessionLocal
from tests.test_missing_data import INCOME_ONLY, upload_csv


def _company_with_data(client, auth_headers, tmp_path) -> str:
    payload = {"name": "Report Co", "industry": "Retail", "country": "India",
               "financial_year": "2026", "business_size": "small", "employees": 5}
    company_id = client.post("/api/company", json=payload, headers=auth_headers).json()["id"]
    upload_csv(company_id, INCOME_ONLY, tmp_path)
    return company_id


def test_report_downloads_without_touching_disk(client, auth_headers, tmp_path):
    cid = _company_with_data(client, auth_headers, tmp_path)
    report_id = client.post(f"/api/report/{cid}", headers=auth_headers).json()["report_id"]

    assert not (Path(settings.REPORTS_DIR) / cid).exists()  # nothing for a restart to wipe

    resp = client.get(f"/api/report/{cid}/{report_id}/download", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.content.startswith(b"%PDF")
    assert "attachment" in resp.headers["content-disposition"]


def test_old_report_with_lost_file_is_a_clear_404(client, auth_headers, tmp_path):
    cid = _company_with_data(client, auth_headers, tmp_path)
    db = TestingSessionLocal()
    try:
        legacy = Report(company_id=uuid.UUID(cid), file_path=str(tmp_path / "wiped.pdf"), report_type="full")
        db.add(legacy)
        db.commit()
        legacy_id = legacy.id
    finally:
        db.close()

    resp = client.get(f"/api/report/{cid}/{legacy_id}/download", headers=auth_headers)
    assert resp.status_code == 404
    assert "generate a new report" in resp.json()["detail"]

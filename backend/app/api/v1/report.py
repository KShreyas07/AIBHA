import uuid
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from app.api.deps import get_owned_company
from app.database.session import get_db
from app.models.company import Company
from app.models.report import Report
from app.services.report_service import generate_report

router = APIRouter()


@router.post("/{company_id}")
def create_report(company: Company = Depends(get_owned_company), db: Session = Depends(get_db)) -> dict:
    try:
        report = generate_report(db, company)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"report_id": str(report.id), "download_url": f"/api/report/{company.id}/{report.id}/download"}


@router.get("/{company_id}/{report_id}/download")
def download_report(report_id: uuid.UUID, company: Company = Depends(get_owned_company), db: Session = Depends(get_db)) -> FileResponse:
    report = db.get(Report, report_id)
    if not report or str(report.company_id) != str(company.id):
        raise HTTPException(status_code=404, detail="Report not found")
    filename = f"BizPulse_{company.name}_health_report.pdf"
    if report.content is not None:
        return Response(report.content, media_type="application/pdf",
                        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"})
    if report.file_path and Path(report.file_path).exists():  # report generated before PDFs moved into the database
        return FileResponse(report.file_path, media_type="application/pdf", filename=filename)
    raise HTTPException(status_code=404, detail="This report's file is no longer available — generate a new report")


@router.get("/{company_id}")
def list_reports(company: Company = Depends(get_owned_company), db: Session = Depends(get_db)) -> list[dict]:
    reports = db.query(Report).filter(Report.company_id == company.id).order_by(Report.created_at.desc()).all()
    return [{"id": str(r.id), "report_type": r.report_type, "created_at": r.created_at.isoformat()} for r in reports]

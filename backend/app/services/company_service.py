import shutil
import uuid
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.company import Company
from app.models.user import User
from app.schemas.company import CompanyCreate, CompanyUpdate


def create_company(db: Session, owner: User, payload: CompanyCreate) -> Company:
    company = Company(owner_id=owner.id, **payload.model_dump())
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


def list_companies(db: Session, owner: User) -> list[Company]:
    return db.query(Company).filter(Company.owner_id == owner.id).order_by(Company.created_at.desc()).all()


def update_company(db: Session, company: Company, payload: CompanyUpdate) -> Company:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(company, field, value)
    db.commit()
    db.refresh(company)
    return company


def delete_company(db: Session, company: Company) -> None:
    company_dir = str(company.id)  # a UUID, so it can't escape the base folders
    db.delete(company)
    db.commit()
    # The database cascade removes the rows; uploaded files and older report PDFs live on disk.
    for base in (settings.UPLOAD_DIR, settings.REPORTS_DIR):
        shutil.rmtree(Path(base) / company_dir, ignore_errors=True)

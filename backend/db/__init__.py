from typing import Generator
from sqlalchemy.orm import Session
from db.db_client import SupabaseClient


def get_db() -> Generator[Session, None, None]:
    db = SupabaseClient().get_session()
    try:
        yield db
    finally:
        db.close()

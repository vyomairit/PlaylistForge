import logging
from typing import Optional

from sqlalchemy import create_engine, Engine, event
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import Pool
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.pool import NullPool

from core.config import settings
from core.logging_config import setup_logging
from db.schema import Base

logger = logging.getLogger(__name__)
setup_logging()

class SupabaseClient:
    _instance: Optional["SupabaseClient"] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        try:
            connection_url = self._get_connection_url()
            self.engine = self._create_engine(connection_url)
            self.SessionLocal = sessionmaker(
                bind=self.engine,
                expire_on_commit=False,
                autoflush=False,
                autocommit=False
            )
            self._setup_pool_listeners()
            self._initialized = True
            logger.info("SupabaseClient initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize SupabaseClient: {e}")
            raise
    
    def _get_connection_url(self):
        required_settings = [
            settings.supabase_user,
            settings.supabase_password,
            settings.supabase_host,
            settings.supabase_port,
            settings.supabase_db,
        ]
        
        if not all(required_settings):
            raise ValueError("Missing required Supabase configuration")
        
        return (
            f"postgresql+psycopg2://"
            f"{settings.supabase_user}:{settings.supabase_password}@"
            f"{settings.supabase_host}:{settings.supabase_port}/"
            f"{settings.supabase_db}?sslmode=require"
        )
    
    def _create_engine(
        self,
        connection_url: str,
        pool_pre_ping: bool = True,
    ) -> Engine:
        return create_engine(
            connection_url,
            poolclass=NullPool,
            pool_pre_ping=pool_pre_ping,
            echo=False,
        )
    
    def _setup_pool_listeners(self):
        @event.listens_for(Pool, "connect")
        def receive_connect(dbapi_conn, connection_record):
            logger.debug("Database connection established")
        
        @event.listens_for(Pool, "close")
        def receive_close(dbapi_conn, connection_record):
            logger.debug("Database connection closed")
        
        @event.listens_for(Pool, "detach")
        def receive_detach(dbapi_conn, connection_record):
            logger.debug("Database connection detached from pool")
    
    def validate_connection(self) -> bool:
        try:
            with self.engine.connect() as connection:
                logger.info("Database connection validated successfully")
                return True
        except SQLAlchemyError as e:
            logger.error(f"Database connection validation failed: {e}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error during connection validation: {e}")
            return False
    
    def get_session(self) -> Session:
        return self.SessionLocal()
    
    def create_tables(self):
        Base.metadata.create_all(bind=self.engine)
        logger.info("Database tables created/verified")

    def dispose(self):
        try:
            self.engine.dispose()
            logger.info("Database connection pool disposed successfully")
        except Exception as e:
            logger.error(f"Error disposing database connection pool: {e}")
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.dispose()
    
    def __del__(self):
        try:
            if hasattr(self, "engine"):
                self.engine.dispose()
        except Exception as e:
            logger.error(f"Error during cleanup: {e}")

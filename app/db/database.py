"""
Database connection and session management.

This module handles PostgreSQL connection using SQLAlchemy.
It provides a database session factory and initialization function.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from app.db.models import Base
import os

# Database URL from environment variable or default
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:password@localhost:5432/chatdb")

# Create SQLAlchemy engine
# pool_pre_ping ensures connections are valid before use
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    echo=False  # Set to True for SQL query logging
)

# Session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db():
    """
    Initialize database by creating all tables.
    Call this once at application startup.
    """
    Base.metadata.create_all(bind=engine)


def get_db() -> Session:
    """
    Dependency function for FastAPI to get database session.
    Yields a database session and ensures it's closed after use.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


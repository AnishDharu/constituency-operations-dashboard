from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, verify_password
from app.repositories import user_repository


def login(db: Session, username: str, password: str) -> dict:
    user = user_repository.get_user_by_username(db, username)
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return {
        "access_token": create_access_token(user.username),
        "token_type": "bearer",
        "username": user.username,
        "role": user.role,
    }

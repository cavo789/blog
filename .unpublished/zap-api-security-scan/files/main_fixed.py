"""Bookshop API - the three flaws are fixed."""

import sqlite3
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import PlainTextResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

app = FastAPI(title="Bookshop")

BOOKS = [("Dune", "Frank Herbert"), ("Emma", "Jane Austen"), ("Ulysses", "James Joyce")]
INVOICES = {1: {"owner": "alice", "total": 42}, 2: {"owner": "bob", "total": 99}}
TOKENS = {"alice-token": "alice", "bob-token": "bob"}

db = sqlite3.connect(":memory:", check_same_thread=False)
db.execute("CREATE TABLE books (title TEXT, author TEXT)")
db.executemany("INSERT INTO books VALUES (?, ?)", BOOKS)


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())],
) -> str:
    user = TOKENS.get(credentials.credentials)
    if user is None:
        raise HTTPException(status_code=401, detail="Unknown token")
    return user


@app.get("/books")
async def search_books(title: str) -> list[dict[str, str]]:
    # Fix 1: the value travels separately, it can never become SQL
    query = "SELECT title, author FROM books WHERE title = ?"
    return [{"title": t, "author": a} for t, a in db.execute(query, (title,))]


@app.get("/covers", response_class=PlainTextResponse)
async def read_cover(file: str) -> str:
    # Fix 2: resolve the path first, then refuse anything outside covers/
    covers = Path("covers").resolve()
    path = (covers / file).resolve()
    if not path.is_relative_to(covers) or not path.is_file():
        raise HTTPException(status_code=404, detail="No such cover")
    return path.read_text()


@app.get("/invoices/{invoice_id}")
async def read_invoice(
    invoice_id: int, user: Annotated[str, Depends(current_user)]
) -> dict[str, str | int]:
    # Fix 3: someone else's invoice gets the same answer as a missing one
    invoice = INVOICES.get(invoice_id)
    if invoice is None or invoice["owner"] != user:
        raise HTTPException(status_code=404, detail="No such invoice")
    return invoice

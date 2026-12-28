"""Bookshop API - VULNERABLE ON PURPOSE. Never expose it on a network."""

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
    # Flaw 1: the user input is glued into the SQL query
    query = f"SELECT title, author FROM books WHERE title = '{title}'"
    return [{"title": t, "author": a} for t, a in db.execute(query)]


@app.get("/covers", response_class=PlainTextResponse)
async def read_cover(file: str) -> str:
    # Flaw 2: "../../etc/passwd" is a perfectly valid file name here
    path = Path("covers") / file
    if not path.is_file():
        raise HTTPException(status_code=404, detail="No such cover")
    return path.read_text()


@app.get("/invoices/{invoice_id}")
async def read_invoice(
    invoice_id: int, user: Annotated[str, Depends(current_user)]
) -> dict[str, str | int]:
    # Flaw 3: we know who is asking, but never check who owns the invoice
    if invoice_id not in INVOICES:
        raise HTTPException(status_code=404, detail="No such invoice")
    return INVOICES[invoice_id]

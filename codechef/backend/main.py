from typing import List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import sqlite3

app = FastAPI()

# Allow frontend to connect with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

# Connect to SQLite database
def connect_db():
    return sqlite3.connect("tripsplit.db")

# Create database tables
def create_tables():
    db = connect_db()
    cursor = db.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS trips (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS participants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            trip_id INTEGER,
            name TEXT NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            trip_id INTEGER,
            name TEXT,
            amount INTEGER,
            paid_by TEXT
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS expense_shares (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            expense_id INTEGER,
            person TEXT,
            share INTEGER
        )
    """)

    db.commit()
    db.close()

create_tables()

# Data received when creating a trip
class Trip(BaseModel):
    name: str
    people: List[str]

# Data received when adding an expense
class Expense(BaseModel):
    name: str
    amount: int
    paidBy: str
    people: List[str]
# Home API
@app.get("/")
def home():
    return {"message": "TripSplit Backend is running!"}

# Create a new trip
@app.post("/trips")
def create_trip(trip: Trip):
    db = connect_db()
    cursor = db.cursor()

    cursor.execute(
        "INSERT INTO trips (name) VALUES (?)",
        (trip.name,)
    )

    trip_id = cursor.lastrowid

    for person in trip.people:
        cursor.execute(
            "INSERT INTO participants (trip_id, name) VALUES (?, ?)",
            (trip_id, person)
        )

    db.commit()
    db.close()

    return {
        "message": "Trip created successfully",
        "trip_id": trip_id
    }

# Get all trips
@app.get("/trips")
def get_trips():
    db = connect_db()
    cursor = db.cursor()

    cursor.execute("SELECT * FROM trips")
    trips = cursor.fetchall()

    result = []

    for trip in trips:
        cursor.execute(
            "SELECT name FROM participants WHERE trip_id = ?",
            (trip[0],)
        )

        people = [row[0] for row in cursor.fetchall()]

        result.append({
            "id": trip[0],
            "name": trip[1],
            "people": people
        })

    db.close()

    return result

# Get one trip and its expenses
@app.get("/trips/{trip_id}")
def get_trip(trip_id: int):
    db = connect_db()
    cursor = db.cursor()

    cursor.execute(
        "SELECT * FROM trips WHERE id = ?",
        (trip_id,)
    )

    trip = cursor.fetchone()

    if trip is None:
        db.close()
        raise HTTPException(status_code=404, detail="Trip not found")

    cursor.execute(
        "SELECT name FROM participants WHERE trip_id = ?",
        (trip_id,)
    )

    people = [row[0] for row in cursor.fetchall()]

    cursor.execute(
        "SELECT * FROM expenses WHERE trip_id = ?",
        (trip_id,)
    )

    expenses = []

    for expense in cursor.fetchall():
        cursor.execute(
            "SELECT person, share FROM expense_shares WHERE expense_id = ?",
            (expense[0],)
        )

        shares = {
            row[0]: row[1] for row in cursor.fetchall()
        }

        expenses.append({
            "id": expense[0],
            "name": expense[2],
            "amount": expense[3],
            "paidBy": expense[4],
            "shares": shares,
            "people": list(shares.keys())
        })

    db.close()

    return {
        "id": trip[0],
        "name": trip[1],
        "people": people,
        "expenses": expenses
    }

# Add a new expense
@app.post("/trips/{trip_id}/expenses")
def add_expense(trip_id: int, expense: Expense):
    db = connect_db()
    cursor = db.cursor()

    cursor.execute(
        "SELECT id FROM trips WHERE id = ?",
        (trip_id,)
    )

    if cursor.fetchone() is None:
        db.close()
        raise HTTPException(status_code=404, detail="Trip not found")

    cursor.execute(
        "SELECT name FROM participants WHERE trip_id = ?",
        (trip_id,)
    )

    members = [row[0] for row in cursor.fetchall()]

    if expense.paidBy not in members:
        db.close()
        raise HTTPException(status_code=400, detail="Invalid payer")

    if not expense.people or expense.amount <= 0:
        db.close()
        raise HTTPException(status_code=400, detail="Invalid expense")

    if len(set(expense.people)) != len(expense.people):
        db.close()
        raise HTTPException(status_code=400, detail="Duplicate participants")

    if any(person not in members for person in expense.people):
        db.close()
        raise HTTPException(status_code=400, detail="Invalid participant")

    # Calculate equal shares in paise
    base_share = expense.amount // len(expense.people)
    remainder = expense.amount % len(expense.people)

    cursor.execute(
        """INSERT INTO expenses
        (trip_id, name, amount, paid_by)
        VALUES (?, ?, ?, ?)""",
        (trip_id, expense.name, expense.amount, expense.paidBy)
    )

    expense_id = cursor.lastrowid

    for index, person in enumerate(expense.people):
        share = base_share

        if index < remainder:
            share += 1

        cursor.execute(
            """INSERT INTO expense_shares
            (expense_id, person, share)
            VALUES (?, ?, ?)""",
            (expense_id, person, share)
        )

    db.commit()
    db.close()

    return {
        "message": "Expense added successfully",
        "expense_id": expense_id
    }
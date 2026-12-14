
from flask import Flask, jsonify, request
from flask_cors import CORS
import mysql.connector

app = Flask(__name__)
CORS(app)

ALLOWED_STATUSES = [
    "Pending",
    "Registered",
    "Scheduled",
    "Completed"
]

ALLOWED_BLOOD_GROUPS = [
    "A+", "A-", "B+", "B-",
    "O+", "O-", "AB+", "AB-"
]


# MySQL database connection
def get_db_connection():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password="Root",
        database="blood_donation_db"
    )


def close_db(connection, cursor):
    if cursor:
        cursor.close()
    if connection and connection.is_connected():
        connection.close()


def validate_donation(data, include_status=True):
    required = ["date", "bloodGroup", "hospital"]

    if include_status:
        required.append("status")

    if not all(data.get(field) for field in required):
        return "Please fill in all required fields"

    if data["bloodGroup"] not in ALLOWED_BLOOD_GROUPS:
        return "Invalid blood group"

    if include_status and data["status"] not in ALLOWED_STATUSES:
        return "Invalid donation status"

    return None


@app.route("/")
def home():
    return jsonify({
        "message": "Blood Donation Management System Backend is running!"
    })


@app.route("/api/health")
def health():
    return jsonify({
        "status": "success",
        "message": "Backend is working properly"
    })


# Get all donation records
@app.route("/api/donations", methods=["GET"])
def get_donations():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, donor_id,
                DATE_FORMAT(donation_date, '%Y-%m-%d') AS donation_date,
                blood_group, hospital_name, status
            FROM donation_history
            ORDER BY donation_date DESC
        """)

        return jsonify(cursor.fetchall())

    except mysql.connector.Error as error:
        return jsonify({"message": "Database error", "error": str(error)}), 500

    finally:
        close_db(connection, cursor)


# Add donation record
@app.route("/api/donations", methods=["POST"])
def add_donation():
    data = request.get_json(silent=True) or {}

    error_message = validate_donation(data, include_status=False)
    if error_message:
        return jsonify({"message": error_message}), 400

    status = data.get("status", "Registered")

    if status not in ALLOWED_STATUSES:
        return jsonify({"message": "Invalid donation status"}), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO donation_history
            (donor_id, donation_date, blood_group, hospital_name, status)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            data.get("donor_id"),
            data["date"],
            data["bloodGroup"],
            data["hospital"],
            status
        ))

        connection.commit()
        new_id = cursor.lastrowid

        return jsonify({
            "message": "Donation record added successfully",
            "id": new_id
        }), 201

    except mysql.connector.Error as error:
        if connection:
            connection.rollback()
        return jsonify({"message": "Database error", "error": str(error)}), 500

    finally:
        close_db(connection, cursor)


# Update donation record
@app.route("/api/donations/<int:donation_id>", methods=["PUT"])
def update_donation(donation_id):
    data = request.get_json(silent=True) or {}

    error_message = validate_donation(data)
    if error_message:
        return jsonify({"message": error_message}), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE donation_history
            SET donation_date = %s,
                blood_group = %s,
                hospital_name = %s,
                status = %s
            WHERE id = %s
        """, (
            data["date"],
            data["bloodGroup"],
            data["hospital"],
            data["status"],
            donation_id
        ))

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT id FROM donation_history WHERE id = %s",
                (donation_id,)
            )

            if not cursor.fetchone():
                return jsonify({"message": "Donation record not found"}), 404

        connection.commit()

        return jsonify({
            "message": "Donation record updated successfully"
        })

    except mysql.connector.Error as error:
        if connection:
            connection.rollback()
        return jsonify({"message": "Database error", "error": str(error)}), 500

    finally:
        close_db(connection, cursor)


# Delete donation record
@app.route("/api/donations/<int:donation_id>", methods=["DELETE"])
def delete_donation(donation_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "DELETE FROM donation_history WHERE id = %s",
            (donation_id,)
        )

        if cursor.rowcount == 0:
            return jsonify({"message": "Donation record not found"}), 404

        connection.commit()

        return jsonify({
            "message": "Donation record deleted successfully"
        })

    except mysql.connector.Error as error:
        if connection:
            connection.rollback()
        return jsonify({"message": "Database error", "error": str(error)}), 500

    finally:
        close_db(connection, cursor)


# Track one donation by its ID
@app.route("/api/donations/<int:donation_id>/track", methods=["GET"])
def track_donation(donation_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, donor_id,
                DATE_FORMAT(donation_date, '%Y-%m-%d') AS donation_date,
                blood_group, hospital_name, status
            FROM donation_history
            WHERE id = %s
        """, (donation_id,))

        donation = cursor.fetchone()

        if not donation:
            return jsonify({"message": "Donation record not found"}), 404

        stages = ["Registered", "Scheduled", "Completed"]
        current_status = donation["status"]

        if current_status == "Pending":
            completed_stages = []
        else:
            completed_stages = stages[:stages.index(current_status) + 1]

        donation["tracking"] = [
            {
                "stage": stage,
                "completed": stage in completed_stages
            }
            for stage in stages
        ]

        return jsonify(donation)

    except mysql.connector.Error as error:
        return jsonify({"message": "Database error", "error": str(error)}), 500

    finally:
        close_db(connection, cursor)


# Get donation participation history for a donor
@app.route("/api/donors/<int:donor_id>/history", methods=["GET"])
def donor_history(donor_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, donor_id,
                DATE_FORMAT(donation_date, '%Y-%m-%d') AS donation_date,
                blood_group, hospital_name, status
            FROM donation_history
            WHERE donor_id = %s
            ORDER BY donation_date DESC
        """, (donor_id,))

        records = cursor.fetchall()

        return jsonify({
            "donor_id": donor_id,
            "total_donations": len(records),
            "completed_donations": sum(
                1 for record in records
                if record["status"] == "Completed"
            ),
            "history": records
        })

    except mysql.connector.Error as error:
        return jsonify({"message": "Database error", "error": str(error)}), 500

    finally:
        close_db(connection, cursor)


if __name__ == "__main__":
    app.run(debug=True)

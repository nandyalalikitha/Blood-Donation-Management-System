
import { useState, useEffect } from "react";
import "./donationHistory.css";

const API_URL = "http://127.0.0.1:5000";
const DONOR_ID = 1; // Temporary test donor ID

function DonationHistory() {
  const [donations, setDonations] = useState([]);
  const [donorHistory, setDonorHistory] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const [saving, setSaving] = useState(false);

  const [selectedDonation, setSelectedDonation] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [formData, setFormData] = useState({
    date: "",
    bloodGroup: "",
    hospital: "",
    status: "Registered",
  });

  // Fetch all donation records
  async function fetchDonations() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/donations`);

      if (!response.ok) {
        throw new Error("Unable to fetch donation records");
      }

      const data = await response.json();

      const formattedData = data.map((donation) => ({
        id: donation.id,
        donorId: donation.donor_id,
        date: String(donation.donation_date).slice(0, 10),
        bloodGroup: donation.blood_group,
        hospital: donation.hospital_name,
        status: donation.status,
      }));

      setDonations(formattedData);
    } catch (error) {
      console.error(error);
      setError("Unable to load donation records. Check the backend.");
    } finally {
      setLoading(false);
    }
  }

  // Fetch donor-wise history
  async function fetchDonorHistory() {
    try {
      setHistoryLoading(true);
      setHistoryError("");

      const response = await fetch(
        `${API_URL}/api/donors/${DONOR_ID}/history`
      );

      if (!response.ok) {
        throw new Error("Unable to fetch donor history");
      }

      const data = await response.json();
      setDonorHistory(data);
    } catch (error) {
      console.error(error);
      setHistoryError("Unable to load your donation history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  // Load records when page opens
  useEffect(() => {
    fetchDonations();
    fetchDonorHistory();
  }, []);

  // Calculate filtered donation records
  const filteredDonations = donations.filter((donation) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      donation.hospital.toLowerCase().includes(search) ||
      donation.bloodGroup.toLowerCase().includes(search) ||
      donation.status.toLowerCase().includes(search) ||
      donation.date.includes(search);

    const matchesBloodGroup =
      bloodGroupFilter === "" ||
      donation.bloodGroup === bloodGroupFilter;

    const matchesStatus =
      statusFilter === "" ||
      donation.status === statusFilter;

    return matchesSearch && matchesBloodGroup && matchesStatus;
  });

  const myHistory = donorHistory?.history || [];

  // Handle form changes
  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Add or update donation
  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);

      const isEditing = editingId !== null;

      const url = isEditing
        ? `${API_URL}/api/donations/${editingId}`
        : `${API_URL}/api/donations`;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          donor_id: DONOR_ID,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save donation");
      }

      alert(
        isEditing
          ? "Donation updated successfully!"
          : "Donation added successfully!"
      );

      resetForm();

      await Promise.all([
        fetchDonations(),
        fetchDonorHistory(),
      ]);
    } catch (error) {
      console.error(error);
      alert(error.message || "Unable to save donation.");
    } finally {
      setSaving(false);
    }
  }

  // Edit donation
  function handleEdit(donation) {
    setFormData({
      date: donation.date,
      bloodGroup: donation.bloodGroup,
      hospital: donation.hospital,
      status: donation.status,
    });

    setEditingId(donation.id);
    setShowForm(true);
    setSelectedDonation(null);
  }

  // Delete donation
  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this donation record?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/api/donations/${id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete record");
      }

      alert("Donation record deleted successfully!");

      if (selectedDonation?.id === id) {
        setSelectedDonation(null);
      }

      await Promise.all([
        fetchDonations(),
        fetchDonorHistory(),
      ]);
    } catch (error) {
      console.error(error);
      alert(error.message || "Unable to delete donation.");
    }
  }

  // Track donation
  async function handleTrack(id) {
    try {
      setTrackingLoading(true);
      setSelectedDonation(null);

      const response = await fetch(
        `${API_URL}/api/donations/${id}/track`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to track donation");
      }

      setSelectedDonation(result);
    } catch (error) {
      console.error(error);
      alert(error.message || "Unable to load tracking details.");
    } finally {
      setTrackingLoading(false);
    }
  }

  // Reset form
  function resetForm() {
    setFormData({
      date: "",
      bloodGroup: "",
      hospital: "",
      status: "Registered",
    });

    setEditingId(null);
    setShowForm(false);
  }

  return (
    <div className="donation-container">

      {/* Page heading */}
      <div className="donation-header">
        <h1>Donation History</h1>
        <p>View and manage your previous blood donation records.</p>
      </div>

      {/* Statistics */}
      <div className="donation-stats">
        <div className="stat-card">
          <h3>Total Donations</h3>
          <h2>
            {historyLoading
              ? "..."
              : donorHistory?.total_donations ?? 0}
          </h2>
        </div>

        <div className="stat-card">
          <h3>Completed Donations</h3>
          <h2>
            {historyLoading
              ? "..."
              : donorHistory?.completed_donations ?? 0}
          </h2>
        </div>
      </div>

      {/* My Donation History */}
      <div className="history-section">
        <div className="history-heading">
          <h2>My Donation History</h2>

          <button
            type="button"
            className="add-donation-btn"
            onClick={fetchDonorHistory}
            disabled={historyLoading}
          >
            {historyLoading ? "Refreshing..." : "Refresh History"}
          </button>
        </div>

        {historyLoading ? (
          <p>Loading your donation history...</p>
        ) : historyError ? (
          <p>{historyError}</p>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Blood Group</th>
                <th>Hospital</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {myHistory.map((donation) => (
                <tr key={donation.id}>
                  <td>{donation.donation_date}</td>
                  <td>{donation.blood_group}</td>
                  <td>{donation.hospital_name}</td>
                  <td
                    className={
                      donation.status === "Completed"
                        ? "status-completed"
                        : "status-pending"
                    }
                  >
                    {donation.status}
                  </td>
                </tr>
              ))}

              {myHistory.length === 0 && (
                <tr>
                  <td colSpan="4">
                    No donation history found for this donor.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Donation management */}
      <div className="history-section">

        <div className="history-heading">
          <h2>Previous Donation Records</h2>

          <button
            type="button"
            className="add-donation-btn"
            onClick={() => {
              if (showForm) {
                resetForm();
              } else {
                setSelectedDonation(null);
                setShowForm(true);
              }
            }}
          >
            {showForm ? "Cancel" : "+ Add Donation Record"}
          </button>
        </div>

        {/* Add/Edit form */}
        {showForm && (
          <form className="donation-form" onSubmit={handleSubmit}>
            <h3>
              {editingId !== null
                ? "Edit Donation Record"
                : "New Donation Record"}
            </h3>

            <label>Donation Date</label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              required
            />

            <label>Blood Group</label>
            <select
              name="bloodGroup"
              value={formData.bloodGroup}
              onChange={handleChange}
              required
            >
              <option value="">Select Blood Group</option>

              {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(
                (group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                )
              )}
            </select>

            <label>Hospital Name</label>
            <input
              type="text"
              name="hospital"
              placeholder="Enter hospital name"
              value={formData.hospital}
              onChange={handleChange}
              required
            />

            <label>Donation Status</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              required
            >
              <option value="Pending">Pending</option>
              <option value="Registered">Registered</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
            </select>

            <button
              type="submit"
              className="save-donation-btn"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId !== null
                  ? "Update Donation"
                  : "Save Donation"}
            </button>
          </form>
        )}

        {/* Donation tracking */}
        {trackingLoading && <p>Loading tracking details...</p>}

        {selectedDonation && (
          <div className="tracking-section">
            <div className="tracking-heading">
              <h3>Donation Tracking #{selectedDonation.id}</h3>

              <button
                type="button"
                onClick={() => setSelectedDonation(null)}
              >
                Close
              </button>
            </div>

            <p>
              <strong>Blood Group:</strong> {selectedDonation.blood_group}
            </p>

            <p>
              <strong>Hospital:</strong> {selectedDonation.hospital_name}
            </p>

            <p>
              <strong>Donation Date:</strong> {selectedDonation.donation_date}
            </p>

            <p>
              <strong>Current Status:</strong> {selectedDonation.status}
            </p>

            <div className="tracking-timeline">
              {selectedDonation.tracking.map((stage, index) => (
                <div className="tracking-stage" key={stage.stage}>
                  <span
                    className={
                      stage.completed
                        ? "stage-done"
                        : "stage-waiting"
                    }
                  >
                    {stage.completed ? "✓" : index + 1}
                  </span>

                  <div>
                    <strong>{stage.stage}</strong>
                    <p>
                      {stage.completed
                        ? "Completed"
                        : "Not completed yet"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search and filters */}
        <div className="donation-search">
          <input
            type="text"
            placeholder="Search by hospital, blood group, status or date..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />

          {/* Blood group filter */}
          <select
            value={bloodGroupFilter}
            onChange={(event) => setBloodGroupFilter(event.target.value)}
          >
            <option value="">All Blood Groups</option>
            {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(
              (group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              )
            )}
          </select>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All Statuses</option>
            {["Pending", "Registered", "Scheduled", "Completed"].map(
              (status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              )
            )}
          </select>
        </div>

        {/* Donation records table */}
        {loading ? (
          <p>Loading donation records...</p>
        ) : error ? (
          <p>{error}</p>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Blood Group</th>
                <th>Hospital</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredDonations.map((donation) => (
                <tr key={donation.id}>
                  <td>{donation.date}</td>
                  <td>{donation.bloodGroup}</td>
                  <td>{donation.hospital}</td>

                  <td
                    className={
                      donation.status === "Completed"
                        ? "status-completed"
                        : "status-pending"
                    }
                  >
                    {donation.status}
                  </td>

                  <td>
                    <button
                      type="button"
                      className="edit-btn"
                      onClick={() => handleEdit(donation)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => handleDelete(donation.id)}
                    >
                      Delete
                    </button>

                    <button
                      type="button"
                      className="track-btn"
                      onClick={() => handleTrack(donation.id)}
                    >
                      Track
                    </button>
                  </td>
                </tr>
              ))}

              {filteredDonations.length === 0 && (
                <tr>
                  <td colSpan="5">
                    {searchTerm || bloodGroupFilter || statusFilter
                      ? "No matching donation records found."
                      : "No donation records found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default DonationHistory;

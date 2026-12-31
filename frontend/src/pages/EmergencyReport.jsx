
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    MapPin,
    LocateFixed,
    AlertTriangle,
    ShieldCheck,
    LoaderCircle,
    CheckCircle
} from "lucide-react";

import "./EmergencyReport.css";

const API_URL = "http://localhost:5000/api";

function EmergencyReport() {
    const navigate = useNavigate();

    const token = localStorage.getItem("resqlinkToken");

    const [emergencyType, setEmergencyType] = useState("");
    const [otherType, setOtherType] = useState("");
    const [peopleAffected, setPeopleAffected] = useState("");
    const [peopleStatus, setPeopleStatus] = useState("");
    const [severity, setSeverity] = useState("");
    const [isOngoing, setIsOngoing] = useState("");
    const [accessibility, setAccessibility] = useState("");

    const [locationMode, setLocationMode] = useState("gps");
    const [latitude, setLatitude] = useState(null);
    const [longitude, setLongitude] = useState(null);
    const [locationId, setLocationId] = useState("");

    const [locations, setLocations] = useState([]);
    const [locationLoading, setLocationLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [submitted, setSubmitted] = useState(false);

    useEffect(() => {
        if (!token) {
            navigate("/citizen-login", { replace: true });
            return;
        }

        fetch(`${API_URL}/locations`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
            .then(async (response) => {
                if (!response.ok) {
                    throw new Error("Unable to load locations.");
                }
                return response.json();
            })
            .then((data) => {
                setLocations(Array.isArray(data) ? data : []);
            })
            .catch((err) => {
                console.error("Location loading error:", err);
            });
    }, [token, navigate]);

    const detectLocation = () => {
        setError("");

        if (!navigator.geolocation) {
            setError("GPS is not supported by this browser. Please select your area manually.");
            setLocationMode("manual");
            return;
        }

        setLocationLoading(true);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLatitude(position.coords.latitude);
                setLongitude(position.coords.longitude);
                setLocationLoading(false);
                setLocationMode("gps");
            },
            () => {
                setLocationLoading(false);
                setLocationMode("manual");
                setError("Unable to access GPS. Please select your area manually.");
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }
        );
    };

    const handleEmergencyType = (value) => {
        setEmergencyType(value);
        if (value !== "Other") {
            setOtherType("");
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setMessage("");

        if (!token) {
            navigate("/citizen-login");
            return;
        }

        if (emergencyType === "Other" && !otherType.trim()) {
            setError("Please specify the emergency.");
            return;
        }

        if (
            locationMode === "gps" &&
            (latitude === null || longitude === null)
        ) {
            setError("Please detect your GPS location or select an area manually.");
            return;
        }

        if (locationMode === "manual" && !locationId) {
            setError("Please select your area.");
            return;
        }

        const body = {
            emergency_type: emergencyType,
            ...(emergencyType === "Other"
                ? { other_emergency_type: otherType.trim() }
                : {}),
            people_affected: peopleAffected,
            people_status: peopleStatus,
            severity,
            is_ongoing: isOngoing === "Yes",
            accessibility
        };

        if (locationMode === "gps") {
            body.latitude = latitude;
            body.longitude = longitude;
        } else {
            body.location_id = Number(locationId);
        }

        try {
            setSubmitting(true);

            const response = await fetch(
                `${API_URL}/emergency-reports`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(body)
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to submit emergency report."
                );
            }

            setMessage(data.message || "Emergency report submitted successfully.");
            setSubmitted(true);

        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <div className="emergency-report-page">
                <div className="emergency-success-card">
                    <CheckCircle size={60} />
                    <h1>Report Submitted!</h1>
                    <p>{message}</p>
                    <p>
                        Your emergency report has been received.
                        Please stay safe.
                    </p>
                    <button
                        onClick={() => navigate("/citizen-dashboard")}
                    >
                        Return to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="emergency-report-page">

            <header className="emergency-report-header">
                <button
                    type="button"
                    onClick={() => navigate("/citizen-dashboard")}
                >
                    <ArrowLeft size={19} />
                    Back to Dashboard
                </button>

                <div>
                    <ShieldCheck size={26} />
                    ResQLink
                </div>
            </header>

            <main className="emergency-report-container">

                <section className="emergency-report-heading">
                    <span>
                        <AlertTriangle size={17} />
                        EMERGENCY ASSISTANCE
                    </span>

                    <h1>Report an Emergency</h1>

                    <p>
                        Answer these seven short questions to help
                        coordinate an appropriate response.
                    </p>
                </section>

                <form
                    className="emergency-report-form"
                    onSubmit={handleSubmit}
                >

                    {/* QUESTION 1 */}

                    <section className="report-question">
                        <label>1. What type of emergency has occurred?</label>

                        <div className="report-option-grid">
                            {["Fire", "Flood", "Other"].map((type) => (
                                <button
                                    type="button"
                                    key={type}
                                    className={
                                        emergencyType === type
                                            ? "report-option selected"
                                            : "report-option"
                                    }
                                    onClick={() => handleEmergencyType(type)}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>

                        {emergencyType === "Other" && (
                            <input
                                type="text"
                                maxLength={100}
                                value={otherType}
                                onChange={(e) => setOtherType(e.target.value)}
                                placeholder="Specify the emergency in one line"
                                required
                            />
                        )}
                    </section>

                    {/* QUESTION 2 */}

                    <section className="report-question">
                        <label>2. How many people are affected?</label>

                        <select
                            value={peopleAffected}
                            onChange={(e) => setPeopleAffected(e.target.value)}
                            required
                        >
                            <option value="">Select an option</option>
                            <option value="1">1 person</option>
                            <option value="2-5">2–5 people</option>
                            <option value="6-10">6–10 people</option>
                            <option value="11-20">11–20 people</option>
                            <option value="More than 20">More than 20</option>
                            <option value="Unknown">Not sure</option>
                        </select>
                    </section>

                    {/* QUESTION 3 */}

                    <section className="report-question">
                        <label>3. What is the condition of the people affected?</label>

                        <select
                            value={peopleStatus}
                            onChange={(e) => setPeopleStatus(e.target.value)}
                            required
                        >
                            <option value="">Select an option</option>
                            <option value="People are safe">People are safe</option>
                            <option value="People are injured">People are injured</option>
                            <option value="People are trapped">People are trapped</option>
                            <option value="People are injured and trapped">
                                People are injured and trapped
                            </option>
                            <option value="Unknown">Not sure</option>
                        </select>
                    </section>

                    {/* QUESTION 4 */}

                    <section className="report-question">
                        <label>4. How serious is the situation?</label>

                        <select
                            value={severity}
                            onChange={(e) => setSeverity(e.target.value)}
                            required
                        >
                            <option value="">Select severity</option>
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                            <option value="Critical">Critical</option>
                        </select>
                    </section>

                    {/* QUESTION 5 */}

                    <section className="report-question">
                        <label>5. Is the emergency still ongoing?</label>

                        <div className="report-option-grid">
                            {["Yes", "No"].map((option) => (
                                <button
                                    type="button"
                                    key={option}
                                    className={
                                        isOngoing === option
                                            ? "report-option selected"
                                            : "report-option"
                                    }
                                    onClick={() => setIsOngoing(option)}
                                >
                                    {option}
                                </button>
                            ))}
                        </div>
                    </section>

                    {/* QUESTION 6 */}

                    <section className="report-question">
                        <label>6. What is the current accessibility situation?</label>

                        <select
                            value={accessibility}
                            onChange={(e) => setAccessibility(e.target.value)}
                            required
                        >
                            <option value="">Select an option</option>
                            <option value="Area is accessible">
                                Area is accessible
                            </option>
                            <option value="Road is partially blocked">
                                Road is partially blocked
                            </option>
                            <option value="Road is completely blocked">
                                Road is completely blocked
                            </option>
                            <option value="Area is difficult to reach">
                                Area is difficult to reach
                            </option>
                            <option value="Unknown">Not sure</option>
                        </select>
                    </section>

                    {/* QUESTION 7 */}

                    <section className="report-question">
                        <label>7. Share your emergency location</label>

                        <div className="location-mode-buttons">
                            <button
                                type="button"
                                className={
                                    locationMode === "gps"
                                        ? "report-option selected"
                                        : "report-option"
                                }
                                onClick={() => {
                                    setLocationMode("gps");
                                    setLatitude(null);
                                    setLongitude(null);
                                }}
                            >
                                <LocateFixed size={18} />
                                Use GPS
                            </button>

                            <button
                                type="button"
                                className={
                                    locationMode === "manual"
                                        ? "report-option selected"
                                        : "report-option"
                                }
                                onClick={() => {
                                    setLocationMode("manual");
                                    setLatitude(null);
                                    setLongitude(null);
                                }}
                            >
                                <MapPin size={18} />
                                Select Area
                            </button>
                        </div>

                        {locationMode === "gps" ? (
                            <div className="gps-location-box">
                                <button
                                    type="button"
                                    onClick={detectLocation}
                                    disabled={locationLoading}
                                >
                                    {locationLoading ? (
                                        <LoaderCircle size={18} />
                                    ) : (
                                        <LocateFixed size={18} />
                                    )}

                                    {locationLoading
                                        ? "Detecting location..."
                                        : "Detect My Location"}
                                </button>

                                {latitude !== null && longitude !== null && (
                                    <p>
                                        <CheckCircle size={17} />
                                        GPS location detected successfully.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <select
                                value={locationId}
                                onChange={(e) => setLocationId(e.target.value)}
                                required
                            >
                                <option value="">Select your area</option>

                                {locations.map((location) => (
                                    <option
                                        key={location.location_id}
                                        value={location.location_id}
                                    >
                                        {location.area_name}, {location.city}
                                    </option>
                                ))}
                            </select>
                        )}
                    </section>

                    {error && (
                        <div className="report-error-message">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="submit-emergency-btn"
                        disabled={submitting}
                    >
                        {submitting
                            ? "Submitting Report..."
                            : "Submit Emergency Report"}
                    </button>

                    <p className="report-disclaimer">
                        Please provide accurate information.
                        If you are in immediate danger, contact local
                        emergency services as well.
                    </p>

                </form>

            </main>
        </div>
    );
}

export default EmergencyReport;


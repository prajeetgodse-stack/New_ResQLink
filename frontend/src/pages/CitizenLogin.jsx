
import { useState } from "react";
import { useNavigate } from "react-router-dom";

function CitizenLogin() {
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");

        if (!name.trim()) {
            setError("Please enter your full name.");
            return;
        }

        if (!/^\d{10}$/.test(phone)) {
            setError("Enter a valid 10-digit phone number.");
            return;
        }

        try {
            setLoading(true);

            const response = await fetch(
                "http://localhost:5000/api/auth/citizen-login",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        name: name.trim(),
                        phone
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Citizen login failed."
                );
            }

            localStorage.setItem("resqlinkToken", data.token);
            localStorage.setItem(
                "resqlinkUser",
                JSON.stringify(data.user)
            );

            navigate("/citizen-dashboard");

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            background: "#071522",
            padding: "20px",
            color: "white"
        }}>
            <form
                onSubmit={handleLogin}
                style={{
                    width: "100%",
                    maxWidth: "420px",
                    padding: "35px",
                    borderRadius: "14px",
                    background: "#102536",
                    boxSizing: "border-box"
                }}
            >
                <h2 style={{ marginBottom: "10px" }}>
                    Citizen Login
                </h2>

                <p style={{ color: "#b8c5d1", marginBottom: "25px" }}>
                    Access ResQLink emergency assistance.
                </p>

                <label>Full Name</label>

                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                    style={inputStyle}
                />

                <label>Phone Number</label>

                <input
                    type="tel"
                    value={phone}
                    onChange={(e) =>
                        setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="Enter 10-digit phone number"
                    required
                    style={inputStyle}
                />

                {error && (
                    <p style={{ color: "#ff7777" }}>
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={loading}
                    style={buttonStyle}
                >
                    {loading ? "Logging in..." : "Login"}
                </button>
            </form>
        </div>
    );
}

const inputStyle = {
    width: "100%",
    padding: "13px",
    marginTop: "9px",
    marginBottom: "20px",
    borderRadius: "7px",
    border: "1px solid #526575",
    background: "#f5f7fa",
    color: "#17212b",
    boxSizing: "border-box"
};

const buttonStyle = {
    width: "100%",
    padding: "14px",
    background: "#e34b42",
    color: "white",
    border: "none",
    borderRadius: "7px",
    cursor: "pointer",
    fontWeight: "bold",
    fontSize: "16px"
};

export default CitizenLogin;

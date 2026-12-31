
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Mail, Lock, LogIn, AlertCircle } from "lucide-react";
import "./Login.css";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      const token = data.token || data.accessToken;

      if (!token) {
        throw new Error("Login response did not contain an authentication token.");
      }

      // Check that the logged-in user is an administrator.
      const roleId =
        data.user?.role_id ??
        data.user?.roleId ??
        data.role_id ??
        data.roleId;

      if (Number(roleId) !== 4) {
        throw new Error("Access denied. Administrator login is required.");
      }

      localStorage.setItem("resqlinkToken", token);
      localStorage.setItem("resqlinkUser", JSON.stringify(data.user || {}));

      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-logo">
          <ShieldCheck size={34} />
        </div>

        <h1>ResQ<span>Link</span></h1>
        <p className="login-subtitle">Administrator Portal</p>

        <div className="login-divider"></div>

        <h2>Welcome Back</h2>
        <p className="login-description">
          Sign in to access the emergency response dashboard.
        </p>

        <form onSubmit={handleLogin}>

          <label>Email Address</label>
          <div className="login-input">
            <Mail size={19} />
            <input
              type="email"
              placeholder="Enter administrator email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <label>Password</label>
          <div className="login-input">
            <Lock size={19} />
            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="login-error">
              <AlertCircle size={17} />
              {error}
            </div>
          )}

          <button type="submit" disabled={loading}>
            <LogIn size={19} />
            {loading ? "Signing In..." : "Sign In"}
          </button>

        </form>

        <p className="login-footer">
          ResQLink Disaster & Emergency Response Management System
        </p>

      </div>
    </div>
  );
}

export default Login;

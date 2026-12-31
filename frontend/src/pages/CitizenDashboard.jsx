
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import {
    AlertTriangle,
    BellRing,
    MapPin,
    Ambulance,
    Hospital,
    ClipboardList,
    ShieldCheck,
    LogOut,
    ArrowRight,
    Radio,
    Activity
} from "lucide-react";

import "./CitizenDashboard.css";

function CitizenDashboard() {
    const navigate = useNavigate();

    let user = null;

    try {
        user = JSON.parse(
            localStorage.getItem("resqlinkUser") || "null"
        );
    } catch {
        user = null;
    }

    const token = localStorage.getItem("resqlinkToken");

    useEffect(() => {
        if (!token || Number(user?.role_id) !== 1) {
            navigate("/citizen-login", { replace: true });
        }
    }, [token, user?.role_id, navigate]);

    const handleLogout = () => {
        localStorage.removeItem("resqlinkToken");
        localStorage.removeItem("resqlinkUser");
        navigate("/login", { replace: true });
    };

    const handleEmergencyReporting = () => {
        navigate("/report-emergency");
    };

    if (!token || Number(user?.role_id) !== 1) {
        return null;
    }

    return (
        <div className="citizen-dashboard">

            {/* HEADER */}

            <header className="citizen-header">

                <div className="citizen-brand">
                    <ShieldCheck size={30} />
                    <span>ResQLink</span>
                </div>

                <div className="citizen-header-right">
                    <span className="citizen-user-name">
                        {user?.name || "Citizen"}
                    </span>

                    <button
                        className="citizen-logout-btn"
                        onClick={handleLogout}
                    >
                        <LogOut size={17} />
                        Logout
                    </button>
                </div>

            </header>

            <main className="citizen-main">

                {/* WELCOME SECTION */}

                <section className="citizen-welcome">

                    <div>
                        <span className="citizen-tag">
                            <Activity size={15} />
                            CITIZEN EMERGENCY PORTAL
                        </span>

                        <h1>
                            Welcome, <span>{user?.name || "Citizen"}</span>
                        </h1>

                        <p>
                            Your safety matters. Access emergency assistance,
                            local disaster alerts and rescue information
                            through ResQLink.
                        </p>
                    </div>

                    <div className="citizen-welcome-icon">
                        <ShieldCheck size={65} />
                    </div>

                </section>

                {/* EMERGENCY REPORTING BANNER */}

                <section className="citizen-emergency-banner">

                    <div className="citizen-emergency-icon">
                        <BellRing size={32} />
                    </div>

                    <div className="citizen-emergency-content">
                        <span>NEED IMMEDIATE ASSISTANCE?</span>
                        <h2>Report an Emergency</h2>
                        <p>
                            Report a fire, flood, accident or any other
                            emergency in your area.
                        </p>
                    </div>

                    <button
                        className="citizen-emergency-btn"
                        onClick={handleEmergencyReporting}
                    >
                        Report Now
                        <ArrowRight size={19} />
                    </button>

                </section>

                {/* DASHBOARD FEATURES */}

                <section className="citizen-features-section">

                    <div className="citizen-section-heading">
                        <h2>Emergency Services</h2>
                        <p>
                            Access the essential services available
                            through ResQLink.
                        </p>
                    </div>

                    <div className="citizen-features-grid">

                        {/* EMERGENCY REPORTING */}

                        <div
                            className="citizen-feature-card"
                            role="button"
                            tabIndex={0}
                            aria-label="Open Emergency Reporting"
                            onClick={handleEmergencyReporting}
                            onKeyDown={(event) => {
                                if (
                                    event.key === "Enter" ||
                                    event.key === " "
                                ) {
                                    event.preventDefault();
                                    handleEmergencyReporting();
                                }
                            }}
                            style={{ cursor: "pointer" }}
                        >
                            <div className="citizen-feature-icon red">
                                <AlertTriangle size={27} />
                            </div>

                            <h3>Emergency Reporting</h3>

                            <p>
                                Submit emergency complaints with your
                                location and incident details.
                            </p>

                            <span className="feature-status">
                                Click to report an emergency →
                            </span>
                        </div>

                        {/* DISASTER ALERTS */}

                        <div className="citizen-feature-card">
                            <div className="citizen-feature-icon blue">
                                <Radio size={27} />
                            </div>

                            <h3>Disaster Alerts & News</h3>

                            <p>
                                Receive disaster-related news and official
                                warnings from across Maharashtra.
                            </p>

                            <span className="feature-status">
                                News integration pending
                            </span>
                        </div>

                        {/* RESCUE TEAM TRACKING */}

                        <div className="citizen-feature-card">
                            <div className="citizen-feature-icon cyan">
                                <Ambulance size={27} />
                            </div>

                            <h3>Rescue Team Tracking</h3>

                            <p>
                                View rescue-team assignment information
                                and response status.
                            </p>

                            <span className="feature-status">
                                Tracking integration pending
                            </span>
                        </div>

                        {/* NEARBY HOSPITALS */}

                        <div className="citizen-feature-card">
                            <div className="citizen-feature-icon green">
                                <Hospital size={27} />
                            </div>

                            <h3>Nearby Hospitals</h3>

                            <p>
                                Find nearby hospitals and check
                                available medical facilities.
                            </p>

                            <span className="feature-status">
                                Hospital integration pending
                            </span>
                        </div>

                        {/* MY EMERGENCY REPORTS */}

                        <div className="citizen-feature-card">
                            <div className="citizen-feature-icon purple">
                                <ClipboardList size={27} />
                            </div>

                            <h3>My Emergency Reports</h3>

                            <p>
                                View the status of emergency reports
                                submitted through your account.
                            </p>

                            <span className="feature-status">
                                Report history pending
                            </span>
                        </div>

                        {/* LOCATION SERVICES */}

                        <div className="citizen-feature-card">
                            <div className="citizen-feature-icon amber">
                                <MapPin size={27} />
                            </div>

                            <h3>Location Services</h3>

                            <p>
                                Share your current location to help
                                coordinate emergency assistance.
                            </p>

                            <span className="feature-status">
                                GPS integration pending
                            </span>
                        </div>

                    </div>

                </section>

                {/* INFORMATION SECTION */}

                <section className="citizen-information">

                    <ShieldCheck size={25} />

                    <div>
                        <h3>Your safety comes first</h3>
                        <p>
                            Provide accurate emergency information and
                            location details when submitting a report.
                        </p>
                    </div>

                </section>

                <footer className="citizen-footer">
                    ResQLink – Real-Time Disaster & Emergency Response
                    Management System
                </footer>

            </main>

        </div>
    );
}

export default CitizenDashboard;

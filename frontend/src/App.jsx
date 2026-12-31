
import { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Navbar from "./components/Navbar";
import CitizenLogin from "./pages/CitizenLogin";
import CitizenDashboard from "./pages/CitizenDashboard";
import EmergencyReport from "./pages/EmergencyReport";
import DisasterNews from "./pages/DisasterNews";

import {
  AlertTriangle,
  MapPin,
  Ambulance,
  Hospital,
  Radio,
  ArrowRight,
  Activity,
  BellRing,
  BedDouble,
  ShieldCheck,
  Maximize2,
  Navigation,
  PhoneCall
} from "lucide-react";

import "./App.css";

/* FEATURE CARDS */

const services = [
  {
    title: "Emergency Reporting",
    description: "Report disasters or critical incidents in real-time.",
    icon: BellRing,
    color: "red"
  },
  {
    title: "Live Rescue Tracking",
    description: "Track rescue team locations, status and ongoing operations.",
    icon: MapPin,
    color: "blue"
  },
  {
    title: "Hospital Coordination",
    description: "Find nearby hospitals and check bed availability.",
    icon: Hospital,
    color: "green"
  },
  {
    title: "Disaster Alerts",
    description: "Get updates and warnings about active hazards.",
    icon: AlertTriangle,
    color: "purple"
  },
  {
    title: "Emergency Helplines",
    description: "Access important emergency contact numbers instantly.",
    icon: PhoneCall,
    color: "red",
    isHelpline: true
  }
];

/* EMERGENCY HELPLINES */

const emergencyHelplines = [
  {
    title: "National Emergency",
    description: "Police, fire and emergency assistance",
    number: "112",
    link: "tel:112"
  },
  {
    title: "Ambulance",
    description: "Medical emergencies and ambulance services",
    number: "108",
    link: "tel:108"
  },
  {
    title: "Fire Brigade",
    description: "Fire-related emergencies",
    number: "101",
    link: "tel:101"
  },
  {
    title: "Disaster Management",
    description: "Maharashtra Disaster Response and Relief",
    number: "1070",
    link: "tel:1070"
  },
  {
    title: "State Emergency Operations Centre",
    description: "Maharashtra State Emergency Control Room",
    number: "9321587143",
    link: "tel:+919321587143"
  }
];

/* SAMPLE ALERTS */

const sampleAlerts = [
  {
    title: "Building Fire – Ghatkopar (E)",
    detail: "Sample incident • Rescue response",
    time: "Sample",
    type: "critical"
  },
  {
    title: "Heavy Rainfall Warning – Mumbai",
    detail: "Weather advisory • Monitor conditions",
    time: "Sample",
    type: "warning"
  },
  {
    title: "Waterlogging – Kurla",
    detail: "Sample advisory • Check local conditions",
    time: "Sample",
    type: "warning"
  }
];

/* SAMPLE HOSPITALS */

const sampleHospitals = [
  {
    name: "Rajawadi Hospital",
    area: "Ghatkopar (E)",
    beds: "Sample"
  },
  {
    name: "KEM Hospital",
    area: "Parel",
    beds: "Sample"
  },
  {
    name: "Sion Hospital",
    area: "Sion",
    beds: "Sample"
  }
];

/* HOMEPAGE */

function HomePage() {
  const [showHelplines, setShowHelplines] = useState(false);

  return (
    <div className="app">

      <Navbar />

      <main>

        {/* HERO SECTION */}

        <section className="hero-section" id="home">

          <div className="hero-content">

            <div className="hero-tag">
              <Radio size={17} />
              REAL-TIME DISASTER RESPONSE PLATFORM
            </div>

            <h1>
              When Every Second
              <br />
              Matters, <span>We Respond.</span>
            </h1>

            <p>
              A centralized platform to report emergencies,
              coordinate rescue teams and connect victims
              to nearby hospitals with available facilities.
            </p>

            <div className="hero-actions">

              <a
                href="/citizen-login"
                className="hero-report-btn"
              >
                <BellRing size={22} />
                Report Emergency
                <ArrowRight size={20} />
              </a>

              <a
                href="/citizen-login"
                className="hero-track-btn"
              >
                <MapPin size={22} />
                Track Rescue
              </a>

            </div>

          </div>

          <div className="hero-image-area">
            <div className="hero-image-overlay"></div>

            <div className="hero-image-label">
              <ShieldCheck size={16} />
              COORDINATED EMERGENCY RESPONSE
            </div>
          </div>

        </section>

        {/* SERVICE CARDS */}

        <section className="services-section" id="services">

          <div className="services-grid">

            {services.map((service) => {
              const Icon = service.icon;

              return (
                <a
                  href={
                    service.isHelpline
                      ? "#emergency-helpline"
                      : service.title === "Disaster Alerts"
                      ? "/disaster-news"
                      : "/citizen-login"
                  }
                  className={`service-card ${service.color}`}
                  key={service.title}
                  onClick={(e) => {
                    if (service.isHelpline) {
                      e.preventDefault();
                      setShowHelplines(prev => !prev);
                    }
                  }}
                >

                  <div className="service-card-heading">

                    <div className="service-icon">
                      <Icon size={27} />
                    </div>

                    <h3 className="service-card-title">
                      {service.title}
                    </h3>

                  </div>

                  <p className="service-card-description">
                    {service.description}
                  </p>

                  <ArrowRight
                    className="service-arrow"
                    size={22}
                  />

                </a>
              );
            })}

          </div>

        </section>

        {/* EMERGENCY HELPLINES */}

        {showHelplines && (

          <section
            id="emergency-helpline"
            style={{
              padding: "45px 6%",
              background: "#081827",
              color: "#ffffff"
            }}
          >

            <div
              style={{
                maxWidth: "1200px",
                margin: "0 auto"
              }}
            >

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "15px",
                  marginBottom: "25px"
                }}
              >

                <div>

                  <h2 style={{ marginBottom: "8px" }}>
                    <PhoneCall
                      size={25}
                      style={{
                        marginRight: "10px",
                        verticalAlign: "middle"
                      }}
                    />
                    Emergency Helplines
                  </h2>

                  <p style={{ color: "#b8c7d6" }}>
                    Select a helpline to call the relevant emergency service.
                  </p>

                </div>

                <button
                  onClick={() => setShowHelplines(false)}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "8px",
                    border: "1px solid #52677b",
                    background: "transparent",
                    color: "white",
                    cursor: "pointer"
                  }}
                >
                  Close ✕
                </button>

              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "18px"
                }}
              >

                {emergencyHelplines.map((helpline) => (

                  <div
                    key={helpline.number}
                    style={{
                      background: "#10263a",
                      border: "1px solid #29445c",
                      borderRadius: "14px",
                      padding: "22px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px"
                    }}
                  >

                    <h3 style={{ margin: 0 }}>
                      {helpline.title}
                    </h3>

                    <p
                      style={{
                        color: "#b8c7d6",
                        fontSize: "14px",
                        minHeight: "40px",
                        margin: 0
                      }}
                    >
                      {helpline.description}
                    </p>

                    <a
                      href={helpline.link}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        background: "#d93636",
                        color: "#ffffff",
                        padding: "12px",
                        borderRadius: "8px",
                        textDecoration: "none",
                        fontWeight: "700",
                        fontSize: "17px"
                      }}
                    >
                      <PhoneCall size={17} />
                      Call {helpline.number}
                    </a>

                  </div>

                ))}

              </div>

              <p
                style={{
                  textAlign: "center",
                  color: "#9fb0c0",
                  fontSize: "13px",
                  marginTop: "22px"
                }}
              >
                For immediate emergency assistance, call 112.
              </p>

            </div>

          </section>

        )}

        {/* LIVE OPERATIONS OVERVIEW */}

        <section
          className="operations-section"
          id="dashboard"
        >

          <div className="operations-heading">

            <div className="operations-title">

              <Activity size={37} />

              <div>
                <h2>Live Operations Overview</h2>

                <p>
                  Monitor incidents, rescue deployment and
                  medical support from one place.
                </p>
              </div>

            </div>

            <div className="operations-status">
              <span className="status-dot"></span>
              Preview – API connection pending
            </div>

          </div>

          <div className="operations-grid">

            {/* MAP PANEL */}

            <div
              className="operation-panel map-panel"
              id="tracking"
            >

              <div className="panel-heading">

                <span className="live-map-label">
                  <span className="status-dot red-dot"></span>
                  Map Preview
                </span>

                <Maximize2 size={19} />

              </div>

              <div className="map-content">

                <span className="map-place powai">Powai</span>
                <span className="map-place ghatkopar">Ghatkopar</span>
                <span className="map-place kurla">Kurla</span>
                <span className="map-place andheri">Andheri</span>
                <span className="map-place mumbai">Mumbai</span>
                <span className="map-place sion">Sion</span>

                <div className="map-pin pin-one">
                  <AlertTriangle size={20} />
                </div>

                <div className="map-pin pin-two">
                  <Ambulance size={18} />
                </div>

                <div className="map-pin pin-three">
                  <Hospital size={18} />
                </div>

                <div className="map-pin pin-four">
                  <Navigation size={18} />
                </div>

                <div className="map-legend">

                  <span>
                    <i className="legend-red"></i>
                    Incident
                  </span>

                  <span>
                    <i className="legend-blue"></i>
                    Rescue team
                  </span>

                  <span>
                    <i className="legend-green"></i>
                    Hospital
                  </span>

                </div>

              </div>

            </div>

            {/* ALERTS PANEL */}

            <div
              className="operation-panel alerts-panel"
              id="alerts"
            >

              <div className="panel-heading">

                <h3>
                  <Radio size={21} />
                  Live Alerts
                </h3>

                <a
                  href="/disaster-news"
                  className="view-all"
                >
                  View All <ArrowRight size={16} />
                </a>

              </div>

              <div className="alert-list">

                {sampleAlerts.map((alert) => (

                  <div
                    className={`alert-item ${alert.type}`}
                    key={alert.title}
                  >

                    <div className="alert-symbol">

                      {alert.type === "critical" ? (
                        <BellRing size={25} />
                      ) : (
                        <AlertTriangle size={25} />
                      )}

                    </div>

                    <div className="alert-information">
                      <h4>{alert.title}</h4>
                      <p>{alert.detail}</p>
                    </div>

                    <span className="alert-time">
                      {alert.time}
                    </span>

                  </div>

                ))}

              </div>

            </div>

            {/* HOSPITAL PANEL */}

            <div
              className="operation-panel hospitals-panel"
              id="hospitals"
            >

              <div className="panel-heading">

                <h3>
                  <Hospital size={22} />
                  Nearby Hospitals
                </h3>

                <span className="view-all">
                  View All <ArrowRight size={16} />
                </span>

              </div>

              <div className="hospital-list">

                {sampleHospitals.map((hospital) => (

                  <div
                    className="hospital-item"
                    key={hospital.name}
                  >

                    <div className="hospital-pin">
                      <MapPin size={23} />
                    </div>

                    <div className="hospital-information">
                      <h4>{hospital.name}</h4>
                      <p>{hospital.area}</p>
                    </div>

                    <div className="bed-status">
                      <BedDouble size={17} />
                      {hospital.beds}
                    </div>

                  </div>

                ))}

              </div>

            </div>

          </div>

        </section>

        {/* EMERGENCY REPORTING BANNER */}

        <section className="report-section" id="report">

          <div>

            <span>NEED EMERGENCY ASSISTANCE?</span>

            <h2>Every second matters.</h2>

            <p>
              Report an emergency to initiate the response process.
            </p>

          </div>

          <a
            href="/citizen-login"
            className="report-section-button"
          >
            <AlertTriangle size={19} />
            Report Emergency
            <ArrowRight size={18} />
          </a>

        </section>

      </main>

    </div>
  );
}

/* APPLICATION ROUTES */

function App() {
  return (
    <Routes>

      {/* Public homepage */}

      <Route
        path="/"
        element={<HomePage />}
      />

      {/* Disaster alerts and news */}

      <Route
        path="/disaster-news"
        element={<DisasterNews />}
      />

      {/* Default login route */}

      <Route
        path="/login"
        element={<Navigate to="/citizen-login" replace />}
      />

      {/* Citizen login */}

      <Route
        path="/citizen-login"
        element={<CitizenLogin />}
      />

      {/* Citizen dashboard */}

      <Route
        path="/citizen-dashboard"
        element={<CitizenDashboard />}
      />

      {/* Emergency reporting form */}

      <Route
        path="/report-emergency"
        element={<EmergencyReport />}
      />

      {/* Old administrator login URL */}

      <Route
        path="/admin-login"
        element={<Navigate to="/citizen-login" replace />}
      />

      {/* Old administrator dashboard URL */}

      <Route
        path="/dashboard"
        element={<Navigate to="/" replace />}
      />

      {/* Unknown routes */}

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  );
}

export default App;

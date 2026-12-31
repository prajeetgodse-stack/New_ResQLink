
import { useNavigate } from "react-router-dom";
import {
  Users,
  ShieldCheck,
  ArrowRight,
  MapPinHouse,
  UserRound,
  Phone,
  Mail,
  IdCard
} from "lucide-react";

import "./LoginSelection.css";

function LoginSelection() {
  const navigate = useNavigate();

  return (
    <div className="selection-page">

      <header className="selection-header">
        <div className="selection-brand">
          <div className="selection-brand-icon">
            <MapPinHouse size={35} />
          </div>

          <div>
            <h1>ResQ<span>Link</span></h1>
            <p>DISASTER & EMERGENCY RESPONSE</p>
          </div>
        </div>

        <div className="selection-tagline">
          BE PREPARED <span>•</span> STAY INFORMED
          <span>•</span> STAY SAFE
        </div>
      </header>

      <main className="selection-main">

        <div className="selection-heading">
          <h2>Choose Your Login Type</h2>
          <p>
            Access the ResQLink platform based on your role.
          </p>
          <div className="selection-pulse">
            <span></span>
          </div>
        </div>

        <div className="selection-cards">

          {/* CITIZEN CARD */}
          <div className="selection-card citizen-card">

            <div className="selection-icon citizen-icon">
              <Users size={43} />
            </div>

            <h3>Citizen Login</h3>

            <p className="selection-description">
              For people reporting emergencies and
              viewing local updates.
            </p>

            <div className="selection-details">
              <div>
                <UserRound size={19} />
                <span>Full Name</span>
              </div>

              <div>
                <Phone size={19} />
                <span>Phone Number</span>
              </div>
            </div>

            <button
              className="selection-button citizen-button"
              onClick={() => navigate("/citizen-login")}
            >
              Continue as Citizen
              <ArrowRight size={20} />
            </button>

          </div>

          {/* ADMINISTRATOR CARD */}
          <div className="selection-card admin-card">

            <div className="selection-icon admin-icon">
              <ShieldCheck size={43} />
            </div>

            <h3>Administrator Login</h3>

            <p className="selection-description">
              For authorised disaster-management
              personnel.
            </p>

            <div className="selection-details">
              <div>
                <UserRound size={19} />
                <span>Full Name</span>
              </div>

              <div>
                <Mail size={19} />
                <span>Email ID</span>
              </div>

              <div>
                <IdCard size={19} />
                <span>Employee Number</span>
              </div>
            </div>

            <button
              className="selection-button admin-button"
              onClick={() => navigate("/admin-login")}
            >
              Continue as Administrator
              <ArrowRight size={20} />
            </button>

          </div>

        </div>

        <footer className="selection-footer">
          <span></span>
          TOGETHER FOR A SAFER TOMORROW
          <span></span>
        </footer>

      </main>
    </div>
  );
}

export default LoginSelection;


import {
  LayoutDashboard,
  Radio,
  Hospital,
  Info,
  LogIn,
  House,
  MapPinHouse
} from "lucide-react";

import { Link } from "react-router-dom";

import "./Navbar.css";

function Navbar() {
  return (
    <nav className="navbar">

      <a href="#home" className="nav-brand">
        <div className="brand-icon">
          <MapPinHouse size={30} strokeWidth={2.5} />
        </div>

        <div className="brand-text">
          <h2>ResQ<span>Link</span></h2>
          <p>DISASTER & EMERGENCY RESPONSE</p>
        </div>
      </a>

      <div className="nav-links">

        <a href="#home" className="active">
          <House size={19} /> Home
        </a>

        <a href="#dashboard">
          <LayoutDashboard size={19} /> Dashboard
        </a>

        <a href="#alerts">
          <Radio size={19} /> Live Alerts
        </a>

        <a href="#hospitals">
          <Hospital size={19} /> Hospitals
        </a>

        <a href="#about">
          <Info size={19} /> About
        </a>

      </div>

      <Link to="/login" className="login-button">
        <LogIn size={18} /> Login
      </Link>

    </nav>
  );
}

export default Navbar;

import dynamic from 'next/dynamic';
const ThemeSwitch = dynamic(() => import('../../components/elements/ThemeSwitch'), {
    ssr: false
})
import React, { useState } from "react";
function HeaderLanding() {
    const [isToggled, setToggled] = useState(false);
    const toggleTrueFalse = () => setToggled(!isToggled);
    return (
        <>
            <div className="header landing">
                <div className="container">
                    <div className="row">
                        <div className="col-xl-12">
                            <div className="navigation">
                                <nav className="navbar navbar-expand-lg navbar-light">
                                    <div className="brand-logo">
                                        <a href="/">
                                            <img src="/images/logo.png" alt="" className="logo-primary" />
                                            <img src="/images/logow.png" alt="" className="logo-white" />
                                        </a>
                                    </div>
                                    <button className="navbar-toggler" type="button"onClick={toggleTrueFalse}>
                                        <span className="navbar-toggler-icon"></span>
                                    </button>
                                    <div className={isToggled? "collapse navbar-collapse show" :"collapse navbar-collapse"}>
                                        <ul className="navbar-nav me-auto">

                                            <li className="nav-item dropdown">
                                                <a href="/" className="nav-link">Home</a>
                                            </li>
                                            <li className="nav-item">
                                                <a href="/explore" className="nav-link">Explore</a>
                                            </li>
                                            <li className="nav-item">
                                                <a href="/item" className="nav-link">Item</a>
                                            </li>
                                            <li className="nav-item">
                                                <a href="/collection" className="nav-link">Collection</a>
                                            </li>
                                            <li className="nav-item">
                                                <a href="/profile" className="nav-link">Profile</a>
                                            </li>
                                            <li className="nav-item">
                                                <a href="/upload" className="nav-link">Upload</a>
                                            </li>
                                            <li className="nav-item">
                                                <a href="/dashboard" className="nav-link">Dashboard</a>
                                            </li>

                                        </ul>
                                    </div>

                                    <div className="signin-btn d-flex align-items-center">
                                        <ThemeSwitch/>
                                        <a href="/connect" className="btn btn-primary">Connect</a>
                                    </div>
                                </nav>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
export default HeaderLanding;

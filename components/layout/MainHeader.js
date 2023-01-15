import dynamic from 'next/dynamic';
const ThemeSwitch = dynamic(() => import('../elements/ThemeSwitch'), {
    ssr: false
})
import React, { useState } from "react";
function MainHeader() {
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
                                    {/* <button className="navbar-toggler" type="button"onClick={toggleTrueFalse}>
                                      <span className="navbar-toggler-icon"></span>
                                    </button> */}
                                    <div className={isToggled? "collapse navbar-collapse show" :"collapse navbar-collapse"}>
                                      {/* <ul className="navbar-nav me-auto">
                                        <li className="nav-item dropdown">
                                          <a href="/" className="nav-link">Home</a>
                                        </li>
                                        <li className="nav-item">
                                          <a href="/order" className="nav-link">Order</a>
                                        </li>
                                        <li className="nav-item">
                                          <a href="/order" className="nav-link">Rating</a>
                                        </li>
                                      </ul> */}
                                    </div>

                                    <div className="signin-btn d-flex align-items-center">
                                      {/* <ThemeSwitch/> */}
                                      <a href="/login" className="btn btn-primary">Login</a>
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
export default MainHeader;

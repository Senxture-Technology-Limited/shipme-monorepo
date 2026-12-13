import React, { useState } from "react";
import getConfig from "next/config";

function MainHeader() {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;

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
                      <img src={`/images/${env}/logo-full.png`} alt="" className="logo-primary" />
                      <img src="/images/logow.png" alt="" className="logo-white" />
                    </a>
                  </div>
                  <div className={isToggled ? "collapse navbar-collapse show" : "collapse navbar-collapse"} />

                  <div className="signin-btn d-flex align-items-center">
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

import React from "react";
import LayoutFront from "../components/layout/LayoutFront";
import "react-modal-video/css/modal-video.css";

import Link from "next/link";

function Rating() {
  return (
        <>
          <LayoutFront pageClass={"front"}>
              <div className="intro1 section-padding">
                  <div className="container">
                      <div className="row justify-content-between align-items-center">
                          <div className="col-xl-5 col-lg-6 col-12">
                              <div className="intro-content  my-5">
                                  <h1 className="mb-3">
                                      <span> Rating Calculator</span>
                                  </h1>
                                  <p>
                                    Calculate Rating
                                  </p>

                                  <div className="intro-btn mt-5">
                                      <Link href="/explore">
                                          <a className="btn btn-primary">
                                              Quote
                                              <i className="bi bi-arrow-right"></i>
                                          </a>
                                      </Link>
                                  </div>
                              </div>
                          </div>
                      </div>
                  </div>
              </div>
          </LayoutFront>
      </>
    );
}
export default Rating;

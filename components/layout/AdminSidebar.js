import { useRouter } from "next/router";

function AdminSidebar({urlPrefix}) {
    const router = useRouter();
    return (
        <>
            <div className="sidebar">
                <div className="brand-logo">
                    <a href={urlPrefix} className="full-logo">
                        <img src="/images/logo.png" alt=""/>
                    </a>
                </div>
                <div className="menu">
                    <ul>
                        <li className={router.pathname == "/account" ? "active" : ""}>
                            <a href={`${urlPrefix}/account`}>
                                <span>
                                    <i className="ri-account-circle-line"></i>
                                </span>
                                <span className="nav-text">Account</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/user-tier" ? "active" : ""}>
                            <a href={`${urlPrefix}/user-tier`}>
                                <span>
                                    <i className="ri-file-user-line"></i>
                                </span>
                                <span className="nav-text">User Tier</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/credential" ? "active" : ""}>
                            <a href={`${urlPrefix}/credential`}>
                                <span>
                                    <i className="ri-links-line"></i>
                                </span>
                                <span className="nav-text">Credential</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/zone" ? "active" : ""}>
                            <a href={`${urlPrefix}/zone`}>
                                <span>
                                    <i className="ri-global-line"></i>
                                </span>
                                <span className="nav-text">Zone</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/rate-card" ? "active" : ""}>
                            <a href={`${urlPrefix}/rate-card`}>
                                <span>
                                    <i className="ri-slideshow-line"></i>
                                </span>
                                <span className="nav-text">Rate Card</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/rating" ? "active" : ""}>
                            <a href={`${urlPrefix}/rating`}>
                                <span>
                                    <i className="ri-flag-fill"></i>
                                </span>
                                <span className="nav-text">Rating</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/settings" ? "active" : ""}>
                            <a href={`${urlPrefix}/settings`}>
                                <span>
                                    <i className="ri-settings-3-line"></i>
                                </span>
                                <span className="nav-text">Settings</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/shipment-order" ? "active" : ""}>
                            <a href={`${urlPrefix}/shipment-order`}>
                                <span>
                                    <i className="ri-briefcase-line"></i>
                                </span>
                                <span className="nav-text">Shipment Order</span>
                            </a>
                        </li>
                        <li className={router.pathname == "/login" ? "active" : "logout"}>
                            <a href={`${urlPrefix}/login`}>
                                <span>
                                    <i className="ri-logout-circle-line"></i>
                                </span>
                                <span className="nav-text">Logout</span>
                            </a>
                        </li>
                    </ul>
                </div>

                <div className="card-limit-progress">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <div className="flex-grow-2 me-3">
                            <div className="d-flex justify-content-between mb-1">
                                <h5 className="mb-1">Visa</h5>
                                <p className="mb-0">
                                    <strong>75% </strong>
                                </p>
                            </div>
                            <div className="progress">
                                <div
                                    className="progress-bar bg-light"
                                    role="progressbar"
                                    style={{
                                        width: "75%",
                                    }}
                                ></div>
                            </div>
                        </div>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <div className="flex-grow-2 me-3">
                            <div className="d-flex justify-content-between mb-1">
                                <h5 className="mb-1">Master</h5>
                                <p className="mb-0">
                                    <strong>65% </strong>
                                </p>
                            </div>
                            <div className="progress">
                                <div
                                    className="progress-bar bg-white"
                                    role="progressbar"
                                    style={{
                                        width: "65%",
                                    }}
                                ></div>
                            </div>
                        </div>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <div className="flex-grow-2 me-3">
                            <div className="d-flex justify-content-between mb-1">
                                <h5 className="mb-1">Paypal</h5>
                                <p className="mb-0">
                                    <strong>50% </strong>
                                </p>
                            </div>
                            <div className="progress">
                                <div
                                    className="progress-bar bg-white"
                                    role="progressbar"
                                    style={{
                                        width: "50%",
                                    }}
                                ></div>
                            </div>
                        </div>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <div className="flex-grow-2 me-3">
                            <div className="d-flex justify-content-between mb-1">
                                <h5 className="mb-1">Amex</h5>
                                <p className="mb-0">
                                    <strong>20% </strong>
                                </p>
                            </div>
                            <div className="progress">
                                <div
                                    className="progress-bar bg-white"
                                    role="progressbar"
                                    style={{
                                        width: "20%",
                                    }}
                                >

                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
export default AdminSidebar;

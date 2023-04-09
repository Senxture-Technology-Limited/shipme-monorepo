import { DropdownMenu, DropdownToggle, UncontrolledDropdown } from "reactstrap";
import dynamic from 'next/dynamic'
const ThemeSwitch = dynamic(() => import('../elements/ThemeSwitch'), {
    ssr: false
})
function AdminHeader({urlPrefix, name}) {
    return (
        <>
            <div className="header">
                <div className="container">
                    <div className="row">
                        <div className="col-xxl-12">
                            <div className="header-content">
                                <div className="header-left">
                                    <div className="brand-logo">
                                        <a href="/" className="mini-logo">
                                            <img
                                                src="/images/logoi.png"
                                                alt=""
                                                width="40"
                                            />
                                        </a>
                                    </div>
                                    {/* <div className="search">
                                        <form action="#">
                                            <span>
                                                <i className="ri-search-line"></i>
                                            </span>
                                            <input
                                                type="text"
                                                placeholder="Search Here"
                                            />
                                        </form>
                                    </div> */}
                                </div>

                                <div className="header-right">
                                    <div className="account-name">
                                      <span>{name}</span>
                                    </div>

                                    {/* <ThemeSwitch /> */}
                                    <UncontrolledDropdown
                                        tag="div"
                                        className="dropdown profile_log"
                                    >
                                        <DropdownToggle
                                            tag="div"
                                            data-toggle="dropdown"
                                        >
                                            <div className="user icon-menu active">
                                                <span>
                                                    <img src="/images/avatar/9.jpg" alt="" />
                                                </span>
                                            </div>
                                        </DropdownToggle>
                                        <DropdownMenu
                                            right
                                            className="dropdown-menu"
                                        >
                                            {/* <div className="user-email">
                                                <div className="user">
                                                    <span className="thumb">
                                                        <img
                                                            src="/images/profile/3.png"
                                                            alt=""
                                                        />
                                                    </span>
                                                    <div className="user-info">
                                                        <h5>Jannatul Maowa</h5>
                                                        <span>
                                                            imsaifun@gmail.com
                                                        </span>
                                                    </div>
                                                </div>
                                            </div> */}
                                            <a href={`${urlPrefix}/account`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-account-circle-line"></i>
                                                </span>
                                                Account
                                            </a>
                                            <a href={`${urlPrefix}/credential`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-links-line"></i>
                                                </span>
                                                Credential
                                            </a>
                                            <a href={`${urlPrefix}/zone`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-global-line"></i>
                                                </span>
                                                Zone
                                            </a>
                                            <a href={`${urlPrefix}/rate-card`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-slideshow-line"></i>
                                                </span>
                                                Rate Card
                                            </a>
                                            <a href={`${urlPrefix}/rating`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-flag-fill"></i>
                                                </span>
                                                Rating
                                            </a>
                                            <a href={`${urlPrefix}/settings`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-settings-3-line"></i>
                                                </span>
                                                Settings
                                            </a>
                                            <a href={`${urlPrefix}/shipment-order`} className="dropdown-item">
                                                <span>
                                                    <i className="ri-briefcase-line"></i>
                                                </span>
                                                Shipment Order
                                            </a>
                                            <a href={`${urlPrefix}/login`} className="dropdown-item logout">
                                                <i className="ri-logout-circle-line"></i>
                                                Logout
                                            </a>
                                        </DropdownMenu>
                                    </UncontrolledDropdown>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
export default AdminHeader;

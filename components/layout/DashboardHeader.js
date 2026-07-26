import { DropdownMenu, DropdownToggle, UncontrolledDropdown } from "reactstrap";

import getConfig from 'next/config';
import { isTestnetEnv } from "../../utils/runtime";

function DashboardHeader({ urlPrefix, name }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const hideLogo = isTestnetEnv(env);

  return (
    <>
      <div className="header landing">
        <div className="container">
          <div className="row">
            <div className="col-xl-12">
              <div className="navigation">
                <nav className="navbar navbar-expand-lg navbar-light">
                  {!hideLogo && (
                    <div className="brand-logo">
                      <a href="/">
                        <img src={`/images/${env}/logoh.png`} alt="" className="logo-primary" />
                      </a>
                    </div>
                  )}
                  <div className="collapse navbar-collapse" />

                  <div className="header-right">
                    <div className="account-name">
                      <span>{name}</span>
                    </div>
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
                        end
                        className="dropdown-menu"
                      >
                        <a href={`${urlPrefix}/quote`} className="dropdown-item">
                          <span>
                            <i className="ri-calculator-line"></i>
                          </span>
                          Quote
                        </a>
                        <a href={`${urlPrefix}/order`} className="dropdown-item">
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
                </nav>
              </div>
            </div>
          </div>
        </div >
      </div >
    </>
  );
}
export default DashboardHeader;

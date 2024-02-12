import { DropdownMenu, DropdownToggle, UncontrolledDropdown } from "reactstrap";
import dynamic from 'next/dynamic'

import getConfig from 'next/config';
import { ADMIN_PAGE_LIST } from "../../services/constants";

const ThemeSwitch = dynamic(() => import('../elements/ThemeSwitch'), {
  ssr: false
})
function AdminHeader({ urlPrefix, name }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;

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
                        src={`/images/${env}/logo.png`}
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
                      {
                        ADMIN_PAGE_LIST.map(page => {
                          return <a href={`${urlPrefix}${page.path}`} className="dropdown-item">
                            <span>
                              <i className={page.icon}></i>
                            </span>
                            {page.name}
                          </a>
                        })
                      }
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

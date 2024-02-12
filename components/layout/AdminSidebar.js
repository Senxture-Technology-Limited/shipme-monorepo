import { useRouter } from "next/router";

import getConfig from 'next/config';
import { ADMIN_PAGE_LIST } from "../../services/constants";
function AdminSidebar({ urlPrefix }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;

  const router = useRouter();
  return (
    <>
      <div className="sidebar">
        <div className="brand-logo">
          <a href={urlPrefix} className="full-logo">
            <img src={`/images/${env}/logoh.png`} alt="" />
          </a>
        </div>
        <div className="menu">
          <ul>
            {
              ADMIN_PAGE_LIST.map(page => {
                return <li className={router.pathname == page.path ? "active" : ""}>
                  <a href={`${urlPrefix}${page.path}`}>
                    <span>
                      <i className={page.icon}></i>
                    </span>
                    <span className="nav-text">{page.name}</span>
                  </a>
                </li>
              })
            }
          </ul>
        </div>
      </div>
    </>
  );
}
export default AdminSidebar;

import { useEffect, useState } from "react";
import Bottom from "./Bottom";
import Footer from "./Footer";
import PageHead from "./PageHead";
import PageTitleLanding from "./PageTitleLanding";
import DashboardMenu from "./DashboardMenu";

import { useRouter } from 'next/router';
import { userService } from '../../services/user.service';
import DashboardHeader from "./DashboardHeader";

const LayoutDashboard = ({
  headTitle = "Shipme HK | Dashboard",
  children,
  pageTitle,
  pageTitleSub,
  pageClass,
  pageSegments,
  setUser,
}) => {
  const router = useRouter();
  const urlPrefix = '/dashboard';

  const [thisUser, setThisUser] = useState(null);

  useEffect(async () => {
    const user = await userService.getThisUser('user')

    // redirect to home if not logged in
    if (!user) {
      router.push(`${urlPrefix}/login`); // TODO : redirect back to current page after login
      return
    }

    setThisUser(user)
    setUser && setUser(user)
    setIsAuthed(true)
  }, []);

  const [isAuthed, setIsAuthed] = useState(false);

  return (
    isAuthed ? <>
      <PageHead headTitle={headTitle} />
      <div id="main-wrapper" className={pageClass}>
        <DashboardHeader
          urlPrefix={urlPrefix}
          name={thisUser?.name}
        />
        {pageTitle && (
          <PageTitleLanding
            pageTitle={pageTitle}
            pageTitleSub={pageTitleSub}
            segments={pageSegments}
          />
        )}

        <div className="dashboard-page">
          <div className="container">
            <div className="row">
              <div className="col-12">
                <DashboardMenu 
                  user={thisUser}
                />
              </div>
            </div>
            {children}
          </div>
        </div>
        <Bottom />
        <Footer />
      </div>
    </> : null
  );
};

export default LayoutDashboard;

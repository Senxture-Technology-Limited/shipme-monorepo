import { useEffect, useState } from "react";
import Bottom from "./Bottom";
import Footer from "./Footer";
import MainHeader from "./MainHeader";
import PageHead from "./PageHead";
import PageTitleLanding from "./PageTitleLanding";

import { useRouter } from 'next/router';
import { userService } from '../../services/user.service';

const LayoutDashboard = ({
    headTitle = "Shipme HK | Dashboard",
    children,
    pageTitle,
    pageTitleSub,
    pageClass,
    parent,
    child,
}) => {
    const router = useRouter();
    const urlPrefix = '/dashboard';

    useEffect(async () => {
      const user = await userService.getThisUser()

      // redirect to home if not logged in
      if (user?.user_type != 'user') {
        router.push(`${urlPrefix}/login`); // TODO : redirect back to current page after login
        return
      }
      
      setIsAuthed(true)
    }, []);

    const [isAuthed, setIsAuthed] = useState(false);

    return (
      isAuthed ?  <>
          <PageHead headTitle={headTitle} />
          <div id="main-wrapper" className={pageClass}>
            <MainHeader />
              {pageTitle && (
                <PageTitleLanding
                  pageTitle={pageTitle}
                  pageTitleSub={pageTitleSub}
                  parent={parent}
                  child={child}
                />
              )}

              {children}
            <Bottom />
            <Footer />
          </div>
        </> : null
    );
};

export default LayoutDashboard;

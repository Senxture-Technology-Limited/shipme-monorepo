import { useEffect, useState } from "react";
import { useRouter } from 'next/router';
import AdminHeader from "./AdminHeader";
import PageHead from "./PageHead";
import PageTitle from "./PageTitle";
import AdminSidebar from "./AdminSidebar";

import { userService } from '../../services/user.service';

const LayoutAdmin = ({
    headTitle = "Shipme HK | Admin Panel",
    children,
    pageTitle,
    pageTitleSub,
    pageClass,
    parent,
    child,
}) => {
    const router = useRouter();
    const urlPrefix = '/admin';

    const [height, setHeight] = useState();
    const [isAuthed, setIsAuthed] = useState(false);
    const [user, setUser] = useState(null)

    useEffect(async () => {
      const thisUser = await userService.getThisUser()
      setUser(thisUser)

      // redirect to home if not logged in
      if (thisUser?.user_type != 'admin') {
        router.push(`${urlPrefix}/login`); // TODO : redirect back to current page after login
        return;
      }

      setIsAuthed(true);
      setHeight(window.screen.height);

      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        isAuthed ? <>
            <PageHead headTitle={headTitle} />
            <div id="main-wrapper" className={pageClass}>
                <AdminHeader
                  name={user?.name}
                  urlPrefix={urlPrefix}
                />
                <AdminSidebar
                  urlPrefix={urlPrefix}
                />

                <div className="content-body" style={height ? {  minHeight: height - 122 } : {}}>
                    <div className="container">
                        {pageTitle && (
                            <PageTitle
                                pageTitle={pageTitle}
                                pageTitleSub={pageTitleSub}
                                parent={parent}
                                child={child}
                            />
                        )}
                        {children}
                    </div>
                </div>
            </div>
        </> : null
    );
};

export default LayoutAdmin;

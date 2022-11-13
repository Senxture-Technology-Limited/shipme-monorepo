import { useEffect, useState } from "react";
import { useRouter } from 'next/router';
import Header from "./Header";
import PageHead from "./PageHead";
import PageTitle from "./PageTitle";
import Sidebar from "./sidebar";

import { userService } from '../../services/user.service';

const LayoutAdmin = ({
    headTitle,
    children,
    pageTitle,
    pageTitleSub,
    pageClass,
    parent,
    child,
}) => {
    const router = useRouter();

    useEffect(() => {
        // redirect to home if not logged in
        if (!userService.userValue) {
            router.push('/login'); // TODO : redirect back to current page after login
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const [height, setHeight] = useState();

    useEffect(() => {
        setHeight(window.screen.height);
    }, []);
    return (
        <>
            <PageHead headTitle={headTitle} />
            <div id="main-wrapper" className={pageClass}>
                <Header />
                <Sidebar />

                <div className="content-body" style={{ minHeight: height - 122 }}>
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
        </>
    );
};

export default LayoutAdmin;

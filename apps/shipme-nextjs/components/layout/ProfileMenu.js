import { useRouter } from "next/router";

function ProfileMenu() {
    const router = useRouter();
    return (
        <>
            <ul className="settings-menu">
                <li
                    className={
                        router.pathname == "/profile" ? "active" : ""
                    }
                >
                    <a href="/profile">Profile</a>
                </li>
                <li
                    className={
                        router.pathname == "/created"
                            ? "active"
                            : ""
                    }
                >
                    <a href="/created">Created</a>
                </li>
                <li
                    className={
                        router.pathname == "/collected" ? "active" : ""
                    }
                >
                    <a href="/collected">Collected</a>
                </li>
                <li
                    className={
                        router.pathname == "/activity" ? "active" : ""
                    }
                >
                    <a href="/activity">Activity</a>
                </li>
                <li
                    className={
                        router.pathname == "/onsale"
                            ? "active"
                            : ""
                    }
                >
                    <a href="/onsale">On Sale</a>
                </li>
                <li
                    className={
                        router.pathname == "/liked" ? "active" : ""
                    }
                >
                    <a href="/liked">Liked</a>
                </li>
                <li
                    className={
                        router.pathname == "/following" ? "active" : ""
                    }
                >
                    <a href="/following">Following</a>
                </li>
                <li
                    className={
                        router.pathname == "/followers" ? "active" : ""
                    }
                >
                    <a href="/followers">Followers</a>
                </li>
            </ul>
        </>
    );
}
export default ProfileMenu;

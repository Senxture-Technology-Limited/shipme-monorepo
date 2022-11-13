import { useRouter } from "next/router";

function SettingsMenu() {
    const router = useRouter();
    return (
        <>
            <ul className="settings-menu">
                <li
                    className={
                        router.pathname == "/settings" ? "active" : ""
                    }
                >
                    <a href="/settings">Profile</a>
                </li>
                <li
                    className={
                        router.pathname == "/application"
                            ? "active"
                            : ""
                    }
                >
                    <a href="/application">Application</a>
                </li>
                <li
                    className={
                        router.pathname == "/security" ? "active" : ""
                    }
                >
                    <a href="/security">Security</a>
                </li>
                <li
                    className={
                        router.pathname == "/log" ? "active" : ""
                    }
                >
                    <a href="/log">Log</a>
                </li>
                <li
                    className={
                        router.pathname == "/payment"
                            ? "active"
                            : ""
                    }
                >
                    <a href="/payment">Payment Method</a>
                </li>
                <li
                    className={
                        router.pathname == "/apis" ? "active" : ""
                    }
                >
                    <a href="/apis">API</a>
                </li>
            </ul>
        </>
    );
}
export default SettingsMenu;

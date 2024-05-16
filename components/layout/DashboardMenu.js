import { useRouter } from "next/router";

function ProfileMenu() {
    const router = useRouter();
    const pathname = router.pathname.toLowerCase() + "/"

    return (
      <>
        <ul className="settings-menu">
          <li className={pathname.startsWith("/dashboard/quote/") ? "active" : ""} key="dashboard-menu-option-1">
            <a href="/dashboard/quote">Quote</a>
          </li>
          <li className={pathname.startsWith("/dashboard/order/") ? "active": ""} key="dashboard-menu-option-2">
            <a href="/dashboard/order">Order</a>
          </li>
        </ul>
      </>
    );
}
export default ProfileMenu;

import { useRouter } from "next/router";

function ProfileMenu() {
    const router = useRouter();
    const pathname = router.pathname.toLowerCase() + "/"

    return (
      <>
        <ul className="settings-menu">
          <li className={pathname.startsWith("/dashboard/profile/") ? "active" : ""}>
            <a href="/dashboard/profile">Profile</a>
          </li>
          <li className={pathname.startsWith("/dashboard/order/") ? "active": ""}>
            <a href="/dashboard/order">Order</a>
          </li>
        </ul>
      </>
    );
}
export default ProfileMenu;

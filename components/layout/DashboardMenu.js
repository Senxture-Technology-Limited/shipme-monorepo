import { useRouter } from "next/router";

function ProfileMenu() {
    const router = useRouter();
    return (
      <>
        <ul className="settings-menu">
          <li className={router.pathname == "/dashboard/profile" ? "active" : ""}>
            <a href="/dashboard/profile">Profile</a>
          </li>
          <li className={router.pathname == "/dashboard/order" ? "active": ""}>
            <a href="/dashboard/order">Order</a>
          </li>
        </ul>
      </>
    );
}
export default ProfileMenu;

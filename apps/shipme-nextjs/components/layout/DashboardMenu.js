import { useRouter } from "next/router";

function DashboardMenu({ user }) {
  const router = useRouter();
  const pathname = router.pathname.toLowerCase() + "/"

  return (
    <>
      <ul className="settings-menu">
        <li className={pathname.startsWith("/dashboard/quote/") ? "active" : ""} key="dashboard-menu-option-1">
          <a href="/dashboard/quote">Quote</a>
        </li>
        <li className={pathname.startsWith("/dashboard/order/") ? "active" : ""} key="dashboard-menu-option-2">
          <a href="/dashboard/order">Order</a>
        </li>
        {
          user.config?.allow_other_shipme_acct ? <>
            <li className={pathname.startsWith("/dashboard/batch-order/") ? "active" : ""} key="dashboard-menu-option-2">
              <a href="/dashboard/batch-order">Batch Order</a>
            </li>
          </> : null
        }
      </ul>
    </>
  );
}
export default DashboardMenu;


const AccountTable = ({ accountList, userTierMap, onModify }) => {
  return (
    userTierMap && <>
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              <th>Account Number</th>
              <th>Email</th>
              <th>Name</th>
              <th>User Type</th>
              <th>User Tier</th>
              <th>Blocked</th>
              <th>Order Auto Approve</th>

              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {accountList.map(({ id, account }) => (
              <>
                <tr>
                  <td>{account.acct_no}</td>
                  <td>{account.email}</td>
                  <td>{account.name}</td>
                  <td>
                    <span>
                      {
                        account?.user_type == "admin"
                          ? <i className="ri-admin-fill" />
                          : null
                      }
                      {" " + account?.user_type?.toUpperCase()}
                    </span>
                  </td>
                  <td>{userTierMap[`${account.user_tier}`]?.display_name || account.user_tier}</td>
                  <td>
                    <div style={{ display: "flex" }}>
                      <div className="form-check form-switch" style={{ margin: "0 auto" }}>
                        <input className="form-check-input" type="checkbox" checked={account.blocked} readOnly />
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex" }}>
                      <div className="form-check form-switch" style={{ margin: "0 auto" }}>
                        <input className="form-check-input" type="checkbox" checked={account.order_auto_approve} readOnly />
                      </div>
                    </div>
                  </td>
                  <td><a className="btn btn-primary" onClick={() => { onModify({ ...account, id: id }) }}>Modify</a></td>
                </tr>
              </>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default AccountTable;
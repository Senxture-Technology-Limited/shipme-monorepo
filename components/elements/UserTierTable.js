import React from 'react';

const UserTierTable = ({ userTierList, onModify }) => {
  return (
    <>
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              <th>Display Name</th>
              <th>Order Auto Approve</th>
            </tr>
          </thead>
          <tbody>
            {userTierList.map(({ id, userTier }) => (
              <>
                <tr>
                  <td>{userTier.display_name}</td>
                  <td>
                    <div style={{ display: "flex" }}>
                      <div className="form-check form-switch" style={{ margin: "0 auto" }}>
                        <input className="form-check-input" type="checkbox" checked={userTier.order_auto_approve} readOnly />
                      </div>
                    </div>
                  </td>
                  <td><a className="btn btn-primary" onClick={() => { onModify({ ...userTier, id: id }) }}>Modify</a></td>
                </tr>
              </>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default UserTierTable;
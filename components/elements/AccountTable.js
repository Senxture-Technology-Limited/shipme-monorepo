import React from 'react';

const AccountTable = ({ accountList, onModify }) => {
    return (
        <>
            <div className="table-responsive">
                <table className="table">
                    <thead>
                        <tr>
                            <th>Email</th>
                            <th>Name</th>
                            <th>User Type</th>
                            <th>Blocked</th>

                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {accountList.map(({id, account}) => (
                          <>
                            <tr>
                              <td>{account.email}</td>
                              <td>{account.name}</td>
                              <td>
                                <span>
                                  { 
                                    account?.user_type == "admin" 
                                      ? <i className="ri-admin-fill"/>
                                      : null
                                  } 
                                  {" " + account?.user_type?.toUpperCase()}
                                </span>
                              </td>      
                              <td>
                                <div className="form-check form-switch">
                                  <input className="form-check-input" type="checkbox" checked={account.blocked} readOnly />
                                </div>
                              </td>
                              <td><a className="btn btn-primary" onClick={() => {onModify({...account, id: id})}}>Modify</a></td>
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
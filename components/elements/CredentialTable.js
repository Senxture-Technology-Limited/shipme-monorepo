import React from 'react';

const CredentialTable = ({ credentialList, onModify }) => {
    return (
        <>
            <div className="table-responsive">
                <table className="table">
                    <thead>
                        <tr>
                            <th>Vendor</th>
                            <th>Display Name</th>
                            <th>Account Number</th>
                            <th>Username</th>
                            <th>Password</th>
                            <th>Access Key</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {credentialList.map(({id, credential}) => (
                            <>
                                <tr>
                                    <td>{credential.vendor}</td>
                                    <td>{credential.display_name}</td>
                                    <td>{credential.account_no}</td>
                                    <td>{credential.username}</td>
                                    <td>{credential.password}</td>
                                    <td>{credential.access_key}</td>
                                    <td><a className="btn btn-primary" onClick={() => {onModify({...credential, id: id})}}>Modify</a></td>
                                </tr>
                            </>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
};

export default CredentialTable;
import React from 'react';

const CredentialTable = ({ credentialList, onDelete }) => {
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
                            <th>Remove</th>
                        </tr>
                    </thead>
                    <tbody>
                        {credentialList.map(({ id, attributes }) => (
                            <tr>
                                <td>{attributes.vendor}</td>
                                <td>{attributes.display_name}</td>
                                <td>{attributes.account_no}</td>
                                <td>{attributes.username}</td>
                                <td>{attributes.password}</td>
                                <td>{attributes.access_key}</td>
                                <td><a className="btn btn-secondary" onClick={() => {onDelete(id)}}>X</a></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
};

export default CredentialTable;
import React from 'react';

const UserTierTable = ({ userTierList, onModify }) => {
    return (
        <>
            <div className="table-responsive">
                <table className="table">
                    <thead>
                        <tr>
                            <th>Display Name</th>
                        </tr>
                    </thead>
                    <tbody>
                        {userTierList.map(({id, userTier}) => (
                            <>
                                <tr>
                                    <td>{userTier.display_name}</td>
                                    <td><a className="btn btn-primary" onClick={() => {onModify({...userTier, id: id})}}>Modify</a></td>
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
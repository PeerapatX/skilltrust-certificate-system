// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Public registry for certificate fingerprints. Never store PII here.
contract CertificateRegistry {
    address public owner;

    struct Record {
        bytes32 certificateHash;
        uint64 issuedAt;
        bool exists;
        bool revoked;
    }

    mapping(bytes32 => Record) private records;

    event CertificateRegistered(bytes32 indexed certificateId, bytes32 certificateHash, uint64 issuedAt, address indexed issuer);
    event CertificateRevoked(bytes32 indexed certificateId, address indexed revoker, uint64 revokedAt, bytes32 reasonHash);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error Unauthorized();
    error InvalidInput();
    error AlreadyRegistered();
    error NotRegistered();
    error AlreadyRevoked();

    constructor(address initialOwner) {
        if (initialOwner == address(0)) revert InvalidInput();
        owner = initialOwner;
        emit OwnershipTransferred(address(0), initialOwner);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidInput();
        address previous = owner;
        owner = newOwner;
        emit OwnershipTransferred(previous, newOwner);
    }

    function register(bytes32 certificateId, bytes32 certificateHash) external onlyOwner {
        if (certificateId == bytes32(0) || certificateHash == bytes32(0)) revert InvalidInput();
        if (records[certificateId].exists) revert AlreadyRegistered();
        uint64 issuedAt = uint64(block.timestamp);
        records[certificateId] = Record(certificateHash, issuedAt, true, false);
        emit CertificateRegistered(certificateId, certificateHash, issuedAt, msg.sender);
    }

    function revoke(bytes32 certificateId, bytes32 reasonHash) external onlyOwner {
        Record storage record = records[certificateId];
        if (!record.exists) revert NotRegistered();
        if (record.revoked) revert AlreadyRevoked();
        record.revoked = true;
        emit CertificateRevoked(certificateId, msg.sender, uint64(block.timestamp), reasonHash);
    }

    function verify(bytes32 certificateId, bytes32 certificateHash)
        external view returns (bool registered, bool valid, uint64 issuedAt)
    {
        Record storage record = records[certificateId];
        registered = record.exists;
        issuedAt = record.issuedAt;
        valid = record.exists && !record.revoked && record.certificateHash == certificateHash;
    }

    function getStatus(bytes32 certificateId)
        external view returns (bool registered, bool revoked, uint64 issuedAt)
    {
        Record storage record = records[certificateId];
        return (record.exists, record.revoked, record.issuedAt);
    }
}

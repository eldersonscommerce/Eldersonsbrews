CREATE TABLE eldersons.admin_credentials (
    singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
    username TEXT NOT NULL,
    salt BYTEA NOT NULL,
    password_hash BYTEA NOT NULL
);

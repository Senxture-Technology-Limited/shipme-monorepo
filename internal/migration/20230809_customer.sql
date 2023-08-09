CREATE TABLE customers (
  id VARCHAR(36) NOT NULL,
  account_id VARCHAR(36) NOT NULL,
  customer_no VARCHAR(36) NOT NULL,
  company VARCHAR(255) NOT NULL,
  registered_at TIMESTAMP NOT NULL,
  manager_account_id VARCHAR(36) NOT NULL,
  payment_term_in_days INT NOT NULL,
  contact_json_list_str TEXT NOT NULL,
  address_json_str TEXT NOT NULL,
  status VARCHAR(50) NOT NULL,
  remarks TEXT NOT NULL,
  payment_schedule VARCHAR(100) NOT NULL,
  by_acc VARCHAR(100) NOT NULL,
  credit_limit VARCHAR(100) NOT NULL,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP,
  version INT NOT NULL,

  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(80) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admins_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS barangay_stations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  station_id VARCHAR(64) NOT NULL,
  barangay VARCHAR(120) NOT NULL,
  latitude DECIMAL(10,6) NOT NULL,
  longitude DECIMAL(10,6) NOT NULL,
  water_level_m DECIMAL(5,2) NULL,
  status ENUM('NO DATA', 'SAFE', 'WARNING', 'DANGER') NOT NULL DEFAULT 'NO DATA',
  updated_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_barangay_stations_station_id (station_id),
  UNIQUE KEY uq_barangay_stations_barangay (barangay)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO barangay_stations
  (station_id, barangay, latitude, longitude, water_level_m, status, updated_at)
VALUES
  ('MAMB-POB1-01', 'Poblacion 1', 13.4042, 120.5981, NULL, 'NO DATA', NULL),
  ('MAMB-POB2-02', 'Poblacion 2', 13.4035, 120.5970, NULL, 'NO DATA', NULL),
  ('MAMB-POB8-03', 'Poblacion 8', 13.4055, 120.6005, NULL, 'NO DATA', NULL),
  ('MAMB-BAL-04', 'Balansay', 13.4120, 120.6100, NULL, 'NO DATA', NULL),
  ('MAMB-FAT-05', 'Fatima (Tii)', 13.3950, 120.5900, NULL, 'NO DATA', NULL),
  ('MAMB-PAG-06', 'Pag-asa', 13.3980, 120.6150, NULL, 'NO DATA', NULL),
  ('MAMB-TAY-07', 'Tayamaan', 13.3850, 120.5800, NULL, 'NO DATA', NULL),
  ('MAMB-TAL-08', 'Talabaan', 13.4200, 120.5850, NULL, 'NO DATA', NULL),
  ('MAMB-TAN-09', 'Tangkalan', 13.4300, 120.6050, NULL, 'NO DATA', NULL),
  ('MAMB-SAN-10', 'San Luis (Ligang)', 13.3750, 120.6200, NULL, 'NO DATA', NULL);

-- Zero-SSH Hostinger phpMyAdmin Bootstrap Schema
-- Matches src/db/schema.ts (MySQL 8 / MariaDB InnoDB + utf8mb4_unicode_ci)

CREATE TABLE IF NOT EXISTS `cultivars` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(120) NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `variety_tag` VARCHAR(120) NOT NULL,
  `botanical_name` VARCHAR(160) NOT NULL,
  `category` ENUM('graft', 'plug-tray', 'bulk-seed') NOT NULL,
  `moq` INT NOT NULL,
  `unit_label` VARCHAR(32) NOT NULL,
  `units_per_pack` INT NOT NULL DEFAULT 1,
  `polybag_size` ENUM('5x7', '6x8', '8x10', '10x12', '12x14', 'tray-98', 'sack-25kg') NOT NULL,
  `default_row_spacing_ft` DECIMAL(5, 2) NOT NULL,
  `default_plant_spacing_ft` DECIMAL(5, 2) NOT NULL,
  `base_price_inr` DECIMAL(10, 2) NOT NULL,
  `gst_rate` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  `hsn_code` VARCHAR(16) NOT NULL DEFAULT '0602',
  `image_path` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cultivars_slug` (`slug`),
  KEY `idx_cultivars_category_active` (`category`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `production_batches` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `cultivar_id` INT NOT NULL,
  `batch_code` VARCHAR(64) NOT NULL,
  `ready_date` DATE NOT NULL,
  `available_qty` INT NOT NULL,
  `reserved_qty` INT NOT NULL DEFAULT 0,
  `hardening_days` INT NOT NULL,
  `polyhouse_block` VARCHAR(64) NOT NULL,
  `status` ENUM('propagating', 'hardening', 'ready', 'exhausted') NOT NULL DEFAULT 'propagating',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_production_batches_batch_code` (`batch_code`),
  KEY `idx_batches_cultivar_status_ready` (`cultivar_id`, `status`, `ready_date`),
  CONSTRAINT `fk_production_batches_cultivar`
    FOREIGN KEY (`cultivar_id`) REFERENCES `cultivars` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `price_slabs` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `cultivar_id` INT NOT NULL,
  `min_qty` INT NOT NULL,
  `max_qty` INT NULL,
  `unit_price_inr` DECIMAL(10, 2) NOT NULL,
  `tier_label` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_price_slabs_cultivar_min_qty` (`cultivar_id`, `min_qty`),
  CONSTRAINT `fk_price_slabs_cultivar`
    FOREIGN KEY (`cultivar_id`) REFERENCES `cultivars` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `proforma_inquiries` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `quote_number` VARCHAR(48) NOT NULL,
  `buyer_type` ENUM('orchardist', 'fpo', 'sub-nursery', 'tender') NOT NULL,
  `organization_name` VARCHAR(200) NOT NULL,
  `contact_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `gstin` VARCHAR(15) NULL,
  `delivery_state` VARCHAR(80) NOT NULL,
  `delivery_district` VARCHAR(80) NOT NULL,
  `line_items` JSON NOT NULL,
  `total_units` INT NOT NULL,
  `subtotal_inr` DECIMAL(12, 2) NOT NULL,
  `gst_inr` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `total_inr` DECIMAL(12, 2) NOT NULL,
  `recommended_truck` VARCHAR(64) NOT NULL,
  `truck_utilization_pct` DECIMAL(6, 2) NOT NULL,
  `whatsapp_dispatched` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('new', 'proforma_sent', 'confirmed', 'cancelled') NOT NULL DEFAULT 'new',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_proforma_inquiries_quote_number` (`quote_number`),
  KEY `idx_proforma_status_created` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `distributor_leads` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `tier_code` VARCHAR(40) NOT NULL,
  `organization_name` VARCHAR(200) NOT NULL,
  `contact_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `reg_type` ENUM('gstin', 'nursery-reg', 'fpo-cin') NOT NULL,
  `reg_number` VARCHAR(48) NOT NULL,
  `seasonal_volume_units` INT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_distributor_tier_code` (`tier_code`),
  KEY `idx_distributor_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

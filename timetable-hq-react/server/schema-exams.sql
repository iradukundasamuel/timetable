CREATE TABLE IF NOT EXISTS exam_slots (
  id INT AUTO_INCREMENT PRIMARY KEY, label VARCHAR(30) NOT NULL, start_time TIME NOT NULL, end_time TIME NOT NULL);
CREATE TABLE IF NOT EXISTS exam_periods (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, academic_year VARCHAR(20) NOT NULL, semester INT NOT NULL,
  start_date DATE NOT NULL, end_date DATE NOT NULL, status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  UNIQUE (academic_year, semester, name));
CREATE TABLE IF NOT EXISTS exam_entries (
  id INT AUTO_INCREMENT PRIMARY KEY, period_id INT NOT NULL, module_id INT NOT NULL, class_id INT NOT NULL,
  room_id INT NOT NULL, invigilator_id INT NULL, exam_date DATE NOT NULL, slot_id INT NOT NULL,
  UNIQUE (period_id, module_id),
  FOREIGN KEY (period_id) REFERENCES exam_periods(id) ON DELETE CASCADE,
  FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  FOREIGN KEY (invigilator_id) REFERENCES teachers(id) ON DELETE SET NULL,
  FOREIGN KEY (slot_id) REFERENCES exam_slots(id) ON DELETE CASCADE);

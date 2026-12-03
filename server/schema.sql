CREATE TABLE teachers (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, staff_id VARCHAR(30) UNIQUE,
  email VARCHAR(120), phone VARCHAR(30), max_hours INT NOT NULL DEFAULT 20);
CREATE TABLE classes (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, program VARCHAR(100),
  year INT NOT NULL DEFAULT 1, students INT NOT NULL DEFAULT 30);
CREATE TABLE rooms (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(60) NOT NULL UNIQUE, capacity INT NOT NULL DEFAULT 40,
  type ENUM('classroom','laboratory') NOT NULL DEFAULT 'classroom');
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(50) NOT NULL UNIQUE, full_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(100) NOT NULL, role ENUM('admin','hod','teacher','student') NOT NULL,
  teacher_id INT NULL, class_id INT NULL,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL);
CREATE TABLE modules (
  id INT AUTO_INCREMENT PRIMARY KEY, code VARCHAR(20) NOT NULL, name VARCHAR(120) NOT NULL,
  class_id INT NOT NULL, teacher_id INT NULL, semester INT NOT NULL DEFAULT 1,
  weekly_hours INT NOT NULL DEFAULT 2, room_type ENUM('classroom','laboratory') NOT NULL DEFAULT 'classroom',
  UNIQUE (code, class_id),
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL);
CREATE TABLE time_slots (
  id INT AUTO_INCREMENT PRIMARY KEY, label VARCHAR(20) NOT NULL, start_time TIME NOT NULL, end_time TIME NOT NULL);
CREATE TABLE teacher_unavailable (
  teacher_id INT NOT NULL, day TINYINT NOT NULL, slot_id INT NOT NULL,
  PRIMARY KEY (teacher_id, day, slot_id),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  FOREIGN KEY (slot_id) REFERENCES time_slots(id) ON DELETE CASCADE);
CREATE TABLE timetables (
  id INT AUTO_INCREMENT PRIMARY KEY, class_id INT NOT NULL, academic_year VARCHAR(20) NOT NULL,
  semester INT NOT NULL, status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  UNIQUE (class_id, academic_year, semester),
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE);
CREATE TABLE timetable_entries (
  id INT AUTO_INCREMENT PRIMARY KEY, timetable_id INT NOT NULL, module_id INT NOT NULL,
  class_id INT NOT NULL, teacher_id INT NOT NULL, room_id INT NOT NULL, day TINYINT NOT NULL, slot_id INT NOT NULL,
  FOREIGN KEY (timetable_id) REFERENCES timetables(id) ON DELETE CASCADE,
  FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  FOREIGN KEY (slot_id) REFERENCES time_slots(id) ON DELETE CASCADE);
INSERT INTO time_slots (label,start_time,end_time) VALUES
 ('08:00–10:00','08:00','10:00'),('10:00–12:00','10:00','12:00'),('13:00–15:00','13:00','15:00'),('15:00–17:00','15:00','17:00');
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

-- Section 10 Test Dataset (idempotent seed using fixed deterministic UUIDs)
-- Covers: root couple, multiple marriages, half-siblings, cousin marriages,
-- double first cousins, second cousins, divorced & widowed unions, adopted child,
-- year-only birth precision, deceased members, and outside married-in parents.

insert into public.persons (
  id, first_name, last_name, nickname, gender, birth_date, birth_precision,
  death_date, is_living, birth_place, current_city, occupation, notes
) values
  -- G1 (Khan root)
  ('10000000-0000-4000-8000-000000000001', 'Abdul', 'Khan', 'Dada Jaan', 'male', '1930-01-01', 'year', '2002-05-14', false, 'Peshawar', null, 'Civil Engineer', 'Patriarch of the Khan family archive.'),
  ('10000000-0000-4000-8000-000000000002', 'Rahima', 'Khan', 'Dadi', 'female', '1935-01-01', 'year', '2008-11-02', false, 'Peshawar', null, 'Homemaker', null),

  -- External married-in parents (to test double first cousins without breaking Khan host tree)
  ('10000000-0000-4000-8000-000000000091', 'Kareem', 'Malik', null, 'male', '1932-01-01', 'year', '2001-02-19', false, 'Lahore', null, 'Merchant', null),
  ('10000000-0000-4000-8000-000000000092', 'Zainab', 'Malik', null, 'female', '1937-01-01', 'year', '2011-07-08', false, 'Lahore', null, null, null),

  -- G2
  ('10000000-0000-4000-8000-000000000003', 'Yusuf', 'Khan', null, 'male', '1953-06-15', 'day', null, true, 'Peshawar', 'Islamabad', 'Physician', 'Married Amina, then Sakina.'),
  ('10000000-0000-4000-8000-000000000004', 'Ismail', 'Khan', null, 'male', '1956-09-01', 'month', null, true, 'Peshawar', 'Karachi', 'Architect', null),
  ('10000000-0000-4000-8000-000000000005', 'Zubeida', 'Khan', 'Zubi', 'female', '1959-11-22', 'day', null, true, 'Peshawar', 'Lahore', 'University Lecturer', null),

  -- G2 Spouses
  ('10000000-0000-4000-8000-000000000006', 'Amina', 'Siddiqui', null, 'female', '1956-03-20', 'day', '1988-09-12', false, 'Rawalpindi', null, 'Teacher', null),
  ('10000000-0000-4000-8000-000000000007', 'Sakina', 'Qureshi', null, 'female', '1962-01-01', 'year', null, true, 'Multan', 'Islamabad', 'Pharmacist', null),
  ('10000000-0000-4000-8000-000000000008', 'Noor', 'Malik', null, 'female', '1960-04-11', 'day', null, true, 'Lahore', 'Karachi', 'Interior Designer', 'Sister of Imran Malik.'),
  ('10000000-0000-4000-8000-000000000009', 'Imran', 'Malik', null, 'male', '1955-08-05', 'day', null, true, 'Lahore', 'Lahore', 'Accountant', 'Brother of Noor Malik.'),

  -- G3
  ('10000000-0000-4000-8000-000000000010', 'Farhan', 'Khan', null, 'male', '1980-03-14', 'day', null, true, 'Islamabad', 'Islamabad', 'Software Engineer', null),
  ('10000000-0000-4000-8000-000000000011', 'Ayesha', 'Khan', null, 'female', '1983-07-25', 'day', null, true, 'Karachi', 'Islamabad', 'Pediatrician', null),
  ('10000000-0000-4000-8000-000000000012', 'Sana', 'Khan', null, 'female', '1992-01-01', 'year', null, true, 'Islamabad', 'Lahore', 'Graphic Designer', 'Half-sister of Farhan.'),
  ('10000000-0000-4000-8000-000000000013', 'Bilal', 'Khan', null, 'male', '1982-12-03', 'day', null, true, 'Lahore', 'Lahore', 'Business Analyst', null),
  ('10000000-0000-4000-8000-000000000014', 'Tariq', 'Khan', null, 'male', '1987-05-10', 'day', null, true, 'Karachi', 'Karachi', 'Mechanical Engineer', 'Adopted son of Ismail and Noor.'),
  ('10000000-0000-4000-8000-000000000015', 'Zaid', 'Khan', null, 'male', '1985-02-18', 'day', null, true, 'Karachi', 'Karachi', 'Dentist', null),
  ('10000000-0000-4000-8000-000000000016', 'Hira', 'Khan', null, 'female', '1986-10-09', 'day', null, true, 'Lahore', 'Karachi', 'Pharmacist', 'Double first cousin of Zaid.'),
  ('10000000-0000-4000-8000-000000000017', 'Kamran', 'Khan', null, 'male', '1982-04-28', 'day', null, true, 'Islamabad', 'Dubai', 'Finance Director', null),
  ('10000000-0000-4000-8000-000000000018', 'Mahira', 'Raza', null, 'female', '1985-09-17', 'day', null, true, 'Karachi', 'Dubai', 'Marketing Lead', null),
  ('10000000-0000-4000-8000-000000000019', 'Mariam', 'Khan', null, 'female', '1988-06-30', 'day', null, true, 'Lahore', 'Toronto', 'Researcher', null),
  ('10000000-0000-4000-8000-000000000020', 'Salman', 'Tariq', null, 'male', '1986-01-12', 'day', null, true, 'Lahore', 'Toronto', 'Product Manager', null),

  -- G4
  ('10000000-0000-4000-8000-000000000021', 'Zoya', 'Khan', null, 'female', '2010-08-09', 'day', null, true, 'Islamabad', 'Islamabad', 'Student', 'Child of Farhan and Ayesha.'),
  ('10000000-0000-4000-8000-000000000022', 'Hamza', 'Khan', null, 'male', '2018-04-02', 'day', null, true, 'Lahore', 'Lahore', null, 'Child of Bilal and Sana.'),
  ('10000000-0000-4000-8000-000000000023', 'Aariz', 'Khan', null, 'male', '2011-01-19', 'day', null, true, 'Dubai', 'Dubai', 'Student', 'Second cousin of Daniyal.'),
  ('10000000-0000-4000-8000-000000000024', 'Daniyal', 'Tariq', null, 'male', '2013-07-14', 'day', null, true, 'Toronto', 'Toronto', 'Student', 'Second cousin of Aariz.')
on conflict (id) do nothing;

-- Unions
insert into public.unions (
  id, partner1_id, partner2_id, status, start_date, end_date, notes
) values
  -- G1
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'widowed', '1950-04-10', '2002-05-14', 'Root couple'),
  ('20000000-0000-4000-8000-000000000091', '10000000-0000-4000-8000-000000000091', '10000000-0000-4000-8000-000000000092', 'widowed', '1952-03-01', '2001-02-19', 'Maternal/paternal Malik grandparents'),

  -- G2
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000006', 'widowed', '1978-05-15', '1988-09-12', 'First marriage of Yusuf'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000007', 'married', '1990-02-18', null, 'Second marriage of Yusuf'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000008', 'married', '1981-11-08', null, null),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000009', 'divorced', '1979-05-12', '1995-03-01', null),

  -- G3 (includes cousin marriages & double first cousin marriage)
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000011', 'married', '2008-10-18', null, 'First cousins (paternal)'),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000012', 'married', '2015-06-21', null, 'First cousins (maternal/paternal)'),
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000016', 'married', '2012-04-06', null, 'Double first cousins'),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000018', 'married', '2009-12-19', null, null),
  ('20000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000020', 'married', '2011-08-27', null, null),

  -- G4 (second cousin marriage test case)
  ('20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000023', '10000000-0000-4000-8000-000000000024', 'married', '2032-01-01', null, 'Second cousins sample union')
on conflict (id) do nothing;

-- Parent-child links
insert into public.parent_child (child_id, parent_id, kind) values
  -- G2 under Abdul + Rahima
  ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'biological'),
  ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'biological'),
  ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'biological'),
  ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'biological'),
  ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'biological'),
  ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', 'biological'),

  -- Noor & Imran under Kareem + Zainab
  ('10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000091', 'biological'),
  ('10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000092', 'biological'),
  ('10000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000091', 'biological'),
  ('10000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000092', 'biological'),

  -- G3 under Yusuf + Amina
  ('10000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000003', 'biological'),
  ('10000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000006', 'biological'),
  ('10000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000003', 'biological'),
  ('10000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000006', 'biological'),

  -- G3 under Yusuf + Sakina
  ('10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000003', 'biological'),
  ('10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000007', 'biological'),

  -- G3 under Ismail + Noor
  ('10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000004', 'biological'),
  ('10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000008', 'biological'),
  ('10000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000004', 'adopted'),
  ('10000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000008', 'adopted'),
  ('10000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000004', 'biological'),
  ('10000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000008', 'biological'),

  -- G3 under Zubeida + Imran
  ('10000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000005', 'biological'),
  ('10000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000009', 'biological'),
  ('10000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000005', 'biological'),
  ('10000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000009', 'biological'),
  ('10000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000005', 'biological'),
  ('10000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000009', 'biological'),

  -- G4
  ('10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000010', 'biological'),
  ('10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000011', 'biological'),
  ('10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000013', 'biological'),
  ('10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000012', 'biological'),
  ('10000000-0000-4000-8000-000000000023', '10000000-0000-4000-8000-000000000017', 'biological'),
  ('10000000-0000-4000-8000-000000000023', '10000000-0000-4000-8000-000000000018', 'biological'),
  ('10000000-0000-4000-8000-000000000024', '10000000-0000-4000-8000-000000000019', 'biological'),
  ('10000000-0000-4000-8000-000000000024', '10000000-0000-4000-8000-000000000020', 'biological')
on conflict (child_id, parent_id) do nothing;

-- Default root = Abdul Khan
insert into public.app_settings (id, default_root_person_id)
values (1, '10000000-0000-4000-8000-000000000001')
on conflict (id) do update
set default_root_person_id = excluded.default_root_person_id;

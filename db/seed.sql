-- Mock players for trying the app locally. Safe to run again: it removes the
-- previous mock players (and any requests with them) first.
--
--   psql sportsmatch -f db/seed.sql
--
-- Mock players have ids starting with "mock_" and can't sign in. They cover
-- every kind of search result: exact matches, close matches (a level apart, a
-- different play style or group size), players too far apart in level to show,
-- players far away, one with no city, and one with the old single skill level.
--
-- Every real account also gets an incoming request from Maya and an upcoming
-- match with Jordan that Chris was added to, so sign in once before running
-- this.

begin;

delete from requests where from_user_id like 'mock\_%' or to_user_id like 'mock\_%';
delete from profiles where id like 'mock\_%';

insert into profiles (id, email, name, username, bio, location, preferred_distance, sports, sport_levels,
                      skill_level, play_style, preferred_group_size) values
  ('mock_01', 'maya@example.com', 'Maya Chen', 'maya_hoops', 'Played college club ball. Looking for fast-paced pickup runs.',
   'San Jose, CA', '10 miles', '{Basketball,Tennis}',
   '{"Basketball": {"skill": "Advanced", "style": "Competitive", "group": "Small Group"},
     "Tennis": {"skill": "Intermediate", "style": "Casual", "group": "1-on-1"}}', '', '', ''),
  ('mock_02', 'jordan@example.com', 'Jordan Brooks', 'jbrooks', 'Down for anything from 1-on-1 to full court.',
   'Santa Clara, CA', '25 miles', '{Basketball}',
   '{"Basketball": {"skill": "Advanced", "style": "Either", "group": "Any"}}', '', '', ''),
  ('mock_03', 'priya@example.com', 'Priya Natarajan', 'priya_n', 'New to pickleball and loving it. Tennis on weekends.',
   'Sunnyvale, CA', '10 miles', '{Pickleball,Tennis}',
   '{"Pickleball": {"skill": "Beginner", "style": "Casual", "group": "1-on-1"},
     "Tennis": {"skill": "Beginner", "style": "Casual", "group": "1-on-1"}}', '', '', ''),
  ('mock_04', 'diego@example.com', 'Diego Ramirez', 'diego_r', 'Trying to level up my game. Happy to play people better than me.',
   'Campbell, CA', '10 miles', '{Basketball,Soccer}',
   '{"Basketball": {"skill": "Intermediate", "style": "Competitive", "group": "Small Group"},
     "Soccer": {"skill": "Intermediate", "style": "Casual", "group": "Large Group"}}', '', '', ''),
  ('mock_05', 'sam@example.com', 'Sam Okafor', 'samo', 'Mostly here for fun runs with a big group.',
   'Milpitas, CA', '25 miles', '{Basketball}',
   '{"Basketball": {"skill": "Advanced", "style": "Casual", "group": "Large Group"}}', '', '', ''),
  ('mock_06', 'lena@example.com', 'Lena Fischer', 'lena_f', 'Pickleball most evenings at Rengstorff Park.',
   'Mountain View, CA', '10 miles', '{Pickleball}',
   '{"Pickleball": {"skill": "Intermediate", "style": "Casual", "group": "Any"}}', '', '', ''),
  ('mock_07', 'marcus@example.com', 'Marcus Lee', 'marcus_l', 'Just picked up a basketball again after ten years.',
   'Fremont, CA', '25 miles', '{Basketball}',
   '{"Basketball": {"skill": "Beginner", "style": "Casual", "group": "Small Group"}}', '', '', ''),
  ('mock_08', 'aisha@example.com', 'Aisha Rahman', 'aisha_r', 'Tournament pickleball player. Badminton for cross-training.',
   'Palo Alto, CA', '25 miles', '{Pickleball,Badminton}',
   '{"Pickleball": {"skill": "Advanced", "style": "Competitive", "group": "1-on-1"},
     "Badminton": {"skill": "Intermediate", "style": "Competitive", "group": "1-on-1"}}', '', '', ''),
  ('mock_09', 'tom@example.com', 'Tom Becker', 'tbecker', 'Will drive for a good run.',
   'Oakland, CA', '50+ miles', '{Basketball}',
   '{"Basketball": {"skill": "Advanced", "style": "Competitive", "group": "Small Group"}}', '', '', ''),
  ('mock_10', 'nina@example.com', 'Nina Park', 'ninap', 'Pickleball newbie and weekend runner.',
   'San Francisco, CA', '50+ miles', '{Pickleball,Running}',
   '{"Pickleball": {"skill": "Beginner", "style": "Either", "group": "1-on-1"},
     "Running": {"skill": "Intermediate", "style": "Casual", "group": "Small Group"}}', '', '', ''),
  ('mock_11', 'chris@example.com', 'Chris Alvarez', 'calvarez', 'Sunday league soccer, pickup hoops during the week.',
   'Gilroy, CA', '50+ miles', '{Soccer,Basketball}',
   '{"Soccer": {"skill": "Intermediate", "style": "Competitive", "group": "Large Group"},
     "Basketball": {"skill": "Advanced", "style": "Competitive", "group": "Any"}}', '', '', ''),
  ('mock_12', 'hana@example.com', 'Hana Sato', 'hana_s', 'Beach volleyball in summer, ping pong all year.',
   'Cupertino, CA', '10 miles', '{Volleyball,"Table Tennis"}',
   '{"Volleyball": {"skill": "Intermediate", "style": "Casual", "group": "Large Group"},
     "Table Tennis": {"skill": "Advanced", "style": "Competitive", "group": "1-on-1"}}', '', '', ''),
  ('mock_13', 'ben@example.com', 'Ben Walsh', 'benw', 'Still learning, but I like keeping score.',
   'Los Gatos, CA', '10 miles', '{Pickleball}',
   '{"Pickleball": {"skill": "Beginner", "style": "Competitive", "group": "Small Group"}}', '', '', ''),
  ('mock_14', 'zoe@example.com', 'Zoe Martin', 'zoe_m', 'Haven''t picked a city yet.',
   '', 'Any', '{Basketball}',
   '{"Basketball": {"skill": "Advanced", "style": "Competitive", "group": "Small Group"}}', '', '', ''),
  ('mock_15', 'ravi@example.com', 'Ravi Kumar', 'ravi_k', 'Racquet sports only.',
   'Berkeley, CA', '25 miles', '{Tennis,Badminton}',
   '{"Tennis": {"skill": "Advanced", "style": "Competitive", "group": "1-on-1"},
     "Badminton": {"skill": "Advanced", "style": "Competitive", "group": "1-on-1"}}', '', '', ''),
  -- Saved preferences before levels were per sport, so only the old single
  -- skill level, play style, and group size are set.
  ('mock_16', 'elena@example.com', 'Elena Rossi', 'elena_r', 'Hasn''t updated her preferences in a while.',
   'San Jose, CA', '5 miles', '{Pickleball,Running}', '{}', 'Intermediate', 'Casual', 'Any');

insert into availability (user_id, day, start_time, end_time) values
  ('mock_01', 'Tuesday', '18:00', '21:00'),
  ('mock_01', 'Saturday', '09:00', '12:00'),
  ('mock_02', 'Monday', '17:30', '20:00'),
  ('mock_02', 'Wednesday', '17:30', '20:00'),
  ('mock_02', 'Sunday', '10:00', '14:00'),
  ('mock_03', 'Thursday', '18:00', '20:00'),
  ('mock_03', 'Saturday', '08:00', '11:00'),
  ('mock_04', 'Friday', '19:00', '22:00'),
  ('mock_05', 'Saturday', '13:00', '17:00'),
  ('mock_05', 'Sunday', '13:00', '17:00'),
  ('mock_06', 'Monday', '18:00', '20:30'),
  ('mock_06', 'Wednesday', '18:00', '20:30'),
  ('mock_07', 'Sunday', '09:00', '11:00'),
  ('mock_08', 'Tuesday', '06:30', '08:30'),
  ('mock_09', 'Saturday', '10:00', '16:00'),
  ('mock_10', 'Sunday', '08:00', '10:00'),
  ('mock_11', 'Thursday', '19:00', '21:00'),
  ('mock_11', 'Sunday', '15:00', '18:00'),
  ('mock_12', 'Friday', '17:00', '19:00'),
  ('mock_13', 'Saturday', '14:00', '16:00'),
  ('mock_14', 'Wednesday', '20:00', '24:00'),
  ('mock_15', 'Tuesday', '17:00', '19:00'),
  ('mock_16', 'Monday', '07:00', '09:00'),
  ('mock_16', 'Thursday', '07:00', '09:00');

-- Requests with every real account, a few days from now.
insert into requests (from_user_id, to_user_id, sport, date, time, duration, location, message, status)
select 'mock_01', id, 'Basketball', current_date + 3, '18:00', 90, 'Watson Park', 'Run a few games after work?', 'pending'
from profiles where id not like 'mock\_%';

insert into requests (from_user_id, to_user_id, sport, date, time, duration, location, message, status)
select 'mock_02', id, 'Basketball', current_date + 2, '17:30', 90, 'Mountain View Community Center', 'Bring a ball if you can.', 'accepted'
from profiles where id not like 'mock\_%';

insert into match_guests (request_id, user_id, added_by)
select id, 'mock_11', 'mock_02' from requests where from_user_id = 'mock_02' and status = 'accepted';

commit;

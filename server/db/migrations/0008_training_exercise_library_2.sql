-- More of the built-in library: what Mats's season and winter programs use that the first
-- library lacked. Weighted pull-ups are "Pull-ups" with the added weight logged as the weight.
INSERT INTO "training_exercises" ("name", "modality", "description", "muscle_groups", "equipment") VALUES
  ('Seated Cable Row', 'strength', NULL, ARRAY['upper back', 'lats', 'biceps'], ARRAY['cable machine']),
  ('Dumbbell Shoulder Press', 'strength', NULL, ARRAY['shoulders', 'triceps'], ARRAY['dumbbells', 'bench']),
  ('Incline Dumbbell Press', 'strength', NULL, ARRAY['upper chest', 'front delts', 'triceps'], ARRAY['dumbbells', 'incline bench']),
  ('Chin-ups', 'strength', NULL, ARRAY['lats', 'biceps'], ARRAY['pull-up bar']),
  ('Cable Woodchop', 'strength', 'Rotation from the hips and chest, arms long: the golf swing''s turn under load.', ARRAY['obliques', 'core'], ARRAY['cable machine']),
  ('Side Plank', 'strength', NULL, ARRAY['obliques', 'core'], ARRAY['bodyweight']),
  ('Bird Dog', 'mobility', NULL, ARRAY['core', 'lower back'], ARRAY['bodyweight']),
  ('Open Book', 'mobility', 'Lying on the side, knees bent, open the top arm to the floor behind: thoracic rotation.', ARRAY['upper back'], ARRAY['bodyweight']),
  ('Thread the Needle', 'mobility', NULL, ARRAY['upper back', 'shoulders'], ARRAY['bodyweight']),
  ('Seated Torso Rotation', 'mobility', NULL, ARRAY['upper back', 'obliques'], ARRAY['bodyweight']),
  ('90/90 Hip Switch', 'mobility', 'Seated with both knees at 90 degrees, switch them side to side: hip rotation.', ARRAY['glutes', 'hip flexors'], ARRAY['bodyweight']),
  ('Med Ball Rotational Throw', 'strength', 'Side-on to a wall, throw the ball by turning from the hips: rotational power.', ARRAY['obliques', 'core', 'glutes'], ARRAY['medicine ball']);

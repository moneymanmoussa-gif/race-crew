-- A third plan level: 0 beginner, 1 intermediate, 2 advanced.
alter table app.profiles drop constraint profiles_level_check, add constraint profiles_level_check check (level in (0, 1, 2));
alter table app.entries drop constraint entries_level_check, add constraint entries_level_check check (level in (0, 1, 2));
alter table app.plans drop constraint plans_level_check, add constraint plans_level_check check (level in (0, 1, 2));

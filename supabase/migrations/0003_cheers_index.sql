-- Each refresh counts the cheers a person received this week.
create index on app.cheers (to_user, week);

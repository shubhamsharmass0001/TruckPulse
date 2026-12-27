create table fleet(id text primary key, route text not null, scenario text default 'Normal', changed bigint default 0, paused boolean default false, seeded boolean default false);
insert into fleet(id,route,seeded,scenario)
select 'TP-'||(100+n),r,true,case n when 2 then 'Overheating' when 6 then 'Battery' when 9 then 'GPS loss' else 'Normal' end
from unnest(array['Hebbal','Whitefield','Silk Board','Yeshwanthpur','Indiranagar','Electronic City','Kengeri','Marathahalli','Peenya','Jayanagar','Hennur','KR Puram']) with ordinality t(r,n);
create table samples(id text references fleet, ts bigint, kind text, payload jsonb not null, primary key(id,kind,ts));
create table tickets(num serial primary key,id text references fleet, fault text,status text default 'Open',owner text default '',active boolean default true, started bigint, evidence text, updated bigint);
create unique index one_ticket on tickets(id,fault) where status<>'Closed';
create table audit(seq serial primary key,num int references tickets on delete cascade,ts bigint,actor text,action text,note text);
